import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import {
  createRoom,
  joinPlayer,
  setPlayerConnection,
  setGroomPlayer,
  kickPlayer,
  addDemoBots,
  clearDemoBots,
  startRound,
  startQuestion,
  submitAnswer,
  setGroomChoiceByHost,
  allHumanPlayersAnswered,
  revealQuestion,
  nextStep,
  addFelicitation,
  reactFelicitation,
  spotlightFelicitation,
  sendCheer,
  updateQuestions,
  resetGameKeepPlayers,
  sanitizeRoomForClient
} from '../shared/gameEngine.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const app = express();
app.use(express.json({ limit: '1mb' }));

// Room store
const rooms = new Map();
const roomSockets = new Map(); // code -> Set<ws>
const allAnsweredAt = new Map(); // `${code}:${round}:${q}` -> timestamp

function getRoom(rawCode) {
  const code = String(rawCode || '').toUpperCase().trim();
  return rooms.get(code) || null;
}

function broadcastRoom(code) {
  const room = rooms.get(code);
  const clients = roomSockets.get(code);
  if (!room || !clients) return;
  for (const ws of clients) {
    if (ws.readyState !== 1) continue;
    const isHost = Boolean(ws.meta?.isHost && ws.meta?.hostSecret === room.hostSecret);
    const snapshot = sanitizeRoomForClient(room, {
      isHost,
      playerId: ws.meta?.playerId || null
    });
    ws.send(JSON.stringify({ type: 'STATE', state: snapshot }));
  }
}

function broadcastCheer(code, cheer) {
  const clients = roomSockets.get(code);
  if (!clients) return;
  const payload = JSON.stringify({ type: 'CHEER', cheer });
  for (const ws of clients) {
    if (ws.readyState === 1) ws.send(payload);
  }
}

function handleAction(room, { action, payload = {}, isHost = false, playerId = null }) {
  const now = Date.now();
  const hostOnlyActions = new Set([
    'START_ROUND',
    'START_QUESTION',
    'NEXT_STEP',
    'REVEAL_NOW',
    'SET_GROOM',
    'SET_GROOM_CHOICE',
    'ADD_BOTS',
    'CLEAR_BOTS',
    'KICK_PLAYER',
    'UPDATE_QUESTIONS',
    'SPOTLIGHT_FELICITATION',
    'RESET_GAME',
    'TOGGLE_AUTO_REVEAL',
    'TOGGLE_SOUND'
  ]);

  if (hostOnlyActions.has(action) && !isHost) {
    return { error: 'Host authorization required for this action.', status: 403 };
  }

  switch (action) {
    case 'START_ROUND':
      startRound(room, payload.roundIndex, now);
      break;
    case 'START_QUESTION':
      startQuestion(room, payload.questionIndex, now);
      break;
    case 'NEXT_STEP':
      nextStep(room, now);
      break;
    case 'REVEAL_NOW':
      revealQuestion(room, now);
      break;
    case 'SET_GROOM':
      setGroomPlayer(room, payload.playerId || null, now);
      break;
    case 'SET_GROOM_CHOICE': {
      const res = setGroomChoiceByHost(room, payload.choiceIndex, now);
      if (res.error) return { error: res.error, status: 400 };
      break;
    }
    case 'ADD_BOTS':
      addDemoBots(room, now);
      break;
    case 'CLEAR_BOTS':
      clearDemoBots(room, now);
      break;
    case 'KICK_PLAYER':
      kickPlayer(room, payload.playerId, now);
      break;
    case 'UPDATE_QUESTIONS':
      updateQuestions(room, payload, now);
      break;
    case 'SPOTLIGHT_FELICITATION':
      spotlightFelicitation(room, payload.felicitationId, now);
      break;
    case 'RESET_GAME':
      resetGameKeepPlayers(room, now);
      break;
    case 'TOGGLE_AUTO_REVEAL':
      room.autoReveal = typeof payload.autoReveal === 'boolean' ? payload.autoReveal : !room.autoReveal;
      room.updatedAt = now;
      break;
    case 'TOGGLE_SOUND':
      room.soundMuted = typeof payload.soundMuted === 'boolean' ? payload.soundMuted : !room.soundMuted;
      room.updatedAt = now;
      break;
    case 'SUBMIT_ANSWER': {
      const pid = playerId || payload.playerId;
      const res = submitAnswer(room, pid, payload.choice, now);
      if (res.error) return { error: res.error, status: 400 };
      break;
    }
    case 'ADD_FELICITATION': {
      const res = addFelicitation(room, { ...payload, playerId: playerId || payload.playerId }, now);
      if (res.error) return { error: res.error, status: 400 };
      break;
    }
    case 'REACT_FELICITATION':
      reactFelicitation(room, payload.felicitationId, payload.reactionKey, now);
      break;
    case 'SEND_CHEER': {
      const cheer = sendCheer(room, playerId || payload.playerId, payload.emoji, now);
      broadcastCheer(room.code, cheer);
      return { ok: true, skipStateBroadcast: true };
    }
    default:
      return { error: `Unknown action: ${action}`, status: 400 };
  }

  return { ok: true };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: 'server', rooms: rooms.size, time: Date.now() });
});

// Create room
app.post('/api/rooms', (req, res) => {
  let code = null;
  if (req.body?.preferredCode) {
    const candidate = String(req.body.preferredCode).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (candidate.length >= 4 && !rooms.has(candidate)) {
      code = candidate;
    }
  }
  let room = createRoom(code);
  while (rooms.has(room.code)) {
    room = createRoom();
  }
  rooms.set(room.code, room);
  roomSockets.set(room.code, new Set());
  res.json({
    code: room.code,
    hostSecret: room.hostSecret,
    state: sanitizeRoomForClient(room, { isHost: true })
  });
});

// Check room exists
app.get('/api/rooms/:code/exists', (req, res) => {
  const room = getRoom(req.params.code);
  res.json({
    exists: Boolean(room),
    code: room ? room.code : String(req.params.code || '').toUpperCase().trim()
  });
});

// Join room
app.post('/api/rooms/:code/join', (req, res) => {
  const room = getRoom(req.params.code);
  if (!room) {
    return res.status(404).json({ error: 'Room not found. Double-check the 6-character code from the Host screen.' });
  }
  const result = joinPlayer(room, req.body || {});
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  broadcastRoom(room.code);
  res.json({
    player: result.player,
    reconnected: result.reconnected,
    state: sanitizeRoomForClient(room, { isHost: false, playerId: result.player.id })
  });
});

// Get room state (REST fallback)
app.get('/api/rooms/:code/state', (req, res) => {
  const room = getRoom(req.params.code);
  if (!room) {
    return res.status(404).json({ error: 'Room not found.' });
  }
  const hostSecret = req.headers['x-host-secret'] || req.query.hostSecret;
  const playerId = req.headers['x-player-id'] || req.query.playerId || null;
  const isHost = Boolean(hostSecret && hostSecret === room.hostSecret);
  res.json({
    state: sanitizeRoomForClient(room, { isHost, playerId: playerId ? String(playerId) : null })
  });
});

// Execute action via REST
app.post('/api/rooms/:code/action', (req, res) => {
  const room = getRoom(req.params.code);
  if (!room) {
    return res.status(404).json({ error: 'Room not found.' });
  }
  const hostSecret = req.headers['x-host-secret'] || req.body?.hostSecret;
  const playerId = req.headers['x-player-id'] || req.body?.playerId || null;
  const isHost = Boolean(hostSecret && hostSecret === room.hostSecret);

  const outcome = handleAction(room, {
    action: req.body?.action,
    payload: req.body?.payload || {},
    isHost,
    playerId
  });
  if (outcome.error) {
    return res.status(outcome.status || 400).json({ error: outcome.error });
  }
  if (!outcome.skipStateBroadcast) {
    broadcastRoom(room.code);
  }
  res.json({
    ok: true,
    state: sanitizeRoomForClient(room, { isHost, playerId })
  });
});

// Serve built SPA if present
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const code = String(url.searchParams.get('code') || '').toUpperCase().trim();
  const hostSecret = url.searchParams.get('hostSecret') || '';
  const playerId = url.searchParams.get('playerId') || '';

  const room = rooms.get(code);
  if (!room) {
    ws.send(JSON.stringify({ type: 'ERROR', error: 'Room not found.' }));
    ws.close();
    return;
  }

  const isHost = Boolean(hostSecret && hostSecret === room.hostSecret);
  ws.isAlive = true;
  ws.meta = { code, isHost, hostSecret, playerId: playerId || null };

  if (!roomSockets.has(code)) roomSockets.set(code, new Set());
  roomSockets.get(code).add(ws);

  if (playerId && room.players[playerId]) {
    setPlayerConnection(room, playerId, true);
    broadcastRoom(code);
  } else {
    ws.send(
      JSON.stringify({
        type: 'STATE',
        state: sanitizeRoomForClient(room, { isHost, playerId: playerId || null })
      })
    );
  }

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (msg?.type === 'PING') {
      ws.send(JSON.stringify({ type: 'PONG', ts: Date.now() }));
      return;
    }
    if (msg?.type === 'ACTION') {
      const outcome = handleAction(room, {
        action: msg.action,
        payload: msg.payload || {},
        isHost: ws.meta.isHost,
        playerId: ws.meta.playerId
      });
      if (outcome.error) {
        ws.send(JSON.stringify({ type: 'ERROR', error: outcome.error }));
        return;
      }
      if (!outcome.skipStateBroadcast) {
        broadcastRoom(code);
      }
    }
  });

  ws.on('close', () => {
    const set = roomSockets.get(code);
    if (set) {
      set.delete(ws);
      if (ws.meta.playerId) {
        const stillOpen = Array.from(set).some((other) => other.meta?.playerId === ws.meta.playerId);
        if (!stillOpen) {
          setPlayerConnection(room, ws.meta.playerId, false);
          broadcastRoom(code);
        }
      }
    }
  });
});

// Timer tick + auto-reveal + cleanup
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    // Prune inactive rooms > 12h old
    if (now - room.updatedAt > 12 * 60 * 60 * 1000) {
      rooms.delete(code);
      roomSockets.delete(code);
      continue;
    }

    if (room.phase === 'QUESTION_ACTIVE') {
      const qKey = `${code}:${room.roundIndex}:${room.questionIndex}`;
      if (room.questionEndsAt && now >= room.questionEndsAt) {
        allAnsweredAt.delete(qKey);
        if (revealQuestion(room, now)) {
          broadcastRoom(code);
        }
      } else if (room.autoReveal && allHumanPlayersAnswered(room)) {
        if (!allAnsweredAt.has(qKey)) {
          allAnsweredAt.set(qKey, now);
        } else if (now - allAnsweredAt.get(qKey) >= 900) {
          allAnsweredAt.delete(qKey);
          if (revealQuestion(room, now)) {
            broadcastRoom(code);
          }
        }
      } else {
        allAnsweredAt.delete(qKey);
      }
    }
  }
}, 400);

// Heartbeat ping
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 25000);

server.listen(PORT, HOST, () => {
  console.log(`Nafisa & AbdulAzeez Bachelor's Night Server running on http://${HOST}:${PORT}`);
});
