import Peer, { DataConnection } from 'peerjs';
import {
  createRoom as createEngineRoom,
  generateRoomCode,
  joinPlayer,
  randomId,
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
} from '../../shared/gameEngine.mjs';
import { getSupabaseClient, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabaseClient';
import { CheerEvent, Player, RoomState, TransportMode } from '../types';

export interface SessionConnection {
  mode: TransportMode;
  code: string;
  isHost: boolean;
  hostSecret?: string;
  playerId?: string;
  sendAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
  disconnect: () => void;
}

export function getJoinUrl(code: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('join', code.toUpperCase());
  return url.toString();
}

export async function detectTransportMode(): Promise<TransportMode> {
  const params = new URLSearchParams(window.location.search);
  const forced = params.get('mode');
  if (forced === 'p2p') return 'p2p';
  if (forced === 'supabase') return 'supabase';

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1800);
    const res = await fetch('/api/health', { signal: controller.signal, cache: 'no-store' });
    window.clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data?.ok) return 'server';
    }
  } catch {
    // Static build (e.g. GitHub Pages) -> use Supabase Realtime!
  }

  if (SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY) {
    return 'supabase';
  }
  return 'p2p';
}

export interface ConnectHandlers {
  onState: (state: RoomState) => void;
  onCheer?: (cheer: CheerEvent) => void;
  onStatusChange?: (status: 'connecting' | 'connected' | 'reconnecting' | 'error', message?: string) => void;
  onError?: (message: string) => void;
}

function applyEngineAction(
  room: any,
  action: string,
  payload: Record<string, unknown>,
  isHost: boolean,
  playerId: string | null
) {
  const now = Date.now();
  const hostOnly = new Set([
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
  if (hostOnly.has(action) && !isHost) return { error: 'Host authorization required' };

  switch (action) {
    case 'START_ROUND':
      startRound(room, Number(payload.roundIndex || 0), now);
      break;
    case 'START_QUESTION':
      startQuestion(room, Number(payload.questionIndex || 0), now);
      break;
    case 'NEXT_STEP':
      nextStep(room, now);
      break;
    case 'REVEAL_NOW':
      revealQuestion(room, now);
      break;
    case 'SET_GROOM':
      setGroomPlayer(room, (payload.playerId as string | null) ?? null, now);
      break;
    case 'SET_GROOM_CHOICE':
      return setGroomChoiceByHost(room, Number(payload.choiceIndex), now);
    case 'ADD_BOTS':
      addDemoBots(room, now);
      break;
    case 'CLEAR_BOTS':
      clearDemoBots(room, now);
      break;
    case 'KICK_PLAYER':
      kickPlayer(room, String(payload.playerId || ''), now);
      break;
    case 'UPDATE_QUESTIONS':
      updateQuestions(room, payload as any, now);
      break;
    case 'SPOTLIGHT_FELICITATION':
      spotlightFelicitation(room, String(payload.felicitationId || ''), now);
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
    case 'SUBMIT_ANSWER':
      return submitAnswer(room, playerId || String(payload.playerId || ''), payload.choice as any, now);
    case 'ADD_FELICITATION':
      return addFelicitation(room, { ...payload, playerId: playerId || payload.playerId } as any, now);
    case 'REACT_FELICITATION':
      reactFelicitation(room, String(payload.felicitationId || ''), String(payload.reactionKey || ''), now);
      break;
    case 'SEND_CHEER': {
      const cheer = sendCheer(room, playerId || String(payload.playerId || ''), String(payload.emoji || '🎉'), now);
      return { ok: true, cheer };
    }
    default:
      return { error: `Unknown action ${action}` };
  }
  return { ok: true };
}

// =========================================================================
// 1. SERVER MODE (Express + WebSocket + REST fallback)
// =========================================================================

export async function createServerHostRoom(preferredCode?: string): Promise<{ code: string; hostSecret: string; state: RoomState }> {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preferredCode })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not create room.');
  return data;
}

export async function joinServerRoom(
  code: string,
  payload: { name: string; roleId: string; emoji: string; playerId?: string; isGroom?: boolean }
): Promise<{ player: Player; reconnected: boolean; state: RoomState }> {
  const clean = code.toUpperCase().trim();
  const res = await fetch(`/api/rooms/${encodeURIComponent(clean)}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Could not join room.');
  return data;
}

export function connectServerSession(
  opts: { code: string; isHost: boolean; hostSecret?: string; playerId?: string },
  handlers: ConnectHandlers
): SessionConnection {
  let ws: WebSocket | null = null;
  let closed = false;
  let reconnectTimer: number | null = null;
  let pollTimer: number | null = null;

  const cleanCode = opts.code.toUpperCase().trim();

  const fetchSnapshot = async () => {
    if (closed) return;
    try {
      const qs = new URLSearchParams();
      if (opts.hostSecret) qs.set('hostSecret', opts.hostSecret);
      if (opts.playerId) qs.set('playerId', opts.playerId);
      const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}/state?${qs.toString()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data?.state) handlers.onState(data.state);
      } else if (res.status === 404) {
        handlers.onError?.('Room expired or no longer exists.');
      }
    } catch {
      // Ignore transient poll errors
    }
  };

  const startPollingFallback = () => {
    if (pollTimer !== null || closed) return;
    pollTimer = window.setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        void fetchSnapshot();
      }
    }, 1800);
  };

  const openWs = () => {
    if (closed) return;
    handlers.onStatusChange?.('connecting');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const qs = new URLSearchParams({ code: cleanCode });
    if (opts.isHost && opts.hostSecret) qs.set('hostSecret', opts.hostSecret);
    if (opts.playerId) qs.set('playerId', opts.playerId);

    const socket = new WebSocket(`${proto}//${window.location.host}/ws?${qs.toString()}`);
    ws = socket;

    socket.onopen = () => {
      handlers.onStatusChange?.('connected');
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    socket.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (msg.type === 'STATE' && msg.state) {
          handlers.onState(msg.state);
        } else if (msg.type === 'CHEER' && msg.cheer) {
          handlers.onCheer?.(msg.cheer);
        } else if (msg.type === 'ERROR' && msg.error) {
          handlers.onError?.(msg.error);
        }
      } catch {
        // Ignore malformed packets
      }
    };

    socket.onclose = () => {
      if (closed) return;
      handlers.onStatusChange?.('reconnecting');
      startPollingFallback();
      reconnectTimer = window.setTimeout(openWs, 1600);
    };

    socket.onerror = () => {
      startPollingFallback();
    };
  };

  openWs();

  const sendAction = async (action: string, payload: Record<string, unknown> = {}) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'ACTION', action, payload }));
      return;
    }
    const res = await fetch(`/api/rooms/${encodeURIComponent(cleanCode)}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        payload,
        hostSecret: opts.hostSecret,
        playerId: opts.playerId
      })
    });
    const data = await res.json();
    if (!res.ok) {
      handlers.onError?.(data.error || 'Action failed');
      throw new Error(data.error || 'Action failed');
    }
    if (data?.state) handlers.onState(data.state);
  };

  return {
    mode: 'server',
    code: cleanCode,
    isHost: opts.isHost,
    hostSecret: opts.hostSecret,
    playerId: opts.playerId,
    sendAction,
    disconnect: () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (pollTimer !== null) window.clearInterval(pollTimer);
      try {
        ws?.close();
      } catch {
        // ignore
      }
    }
  };
}

// =========================================================================
// 2. SUPABASE REALTIME MODE (Static GitHub Pages + Mobile Carrier Friendly)
// =========================================================================

const SB_HOST_BACKUP_KEY = 'na_sb_host_room_v1';

export function getSavedSupabaseHostRoom(): any | null {
  try {
    const raw = localStorage.getItem(SB_HOST_BACKUP_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function createSupabaseHostSession(
  preferredCode: string | undefined,
  handlers: ConnectHandlers,
  existingRoom?: any
): Promise<{ code: string; hostSecret: string; state: RoomState; connection: SessionConnection }> {
  const sb = getSupabaseClient();
  const room = existingRoom || createEngineRoom((preferredCode || null) as any);
  const joinAcks: Record<string, Player> = {};
  const seenEvents = new Set<string>();
  let allAnsweredStamp: number | null = null;
  let lastSeenDbId = 0;
  let closed = false;
  let persistTimer: number | null = null;

  const buildPublicState = () => {
    const base = sanitizeRoomForClient(room, { isHost: false }) as any;
    base.joinAcks = joinAcks;
    return base;
  };

  const persistRoomSnapshot = async () => {
    try {
      localStorage.setItem(SB_HOST_BACKUP_KEY, JSON.stringify(room));
    } catch {
      // ignore storage errors
    }
    const { data, error } = await sb.rpc('na_upsert_room_state', {
      p_code: room.code,
      p_host_secret: room.hostSecret,
      p_public_state: buildPublicState()
    });
    if (error) throw new Error(error.message);
    return Boolean(data);
  };

  // Attempt initial registration; if code is already owned by another host, pick a fresh random code
  let registered = await persistRoomSnapshot();
  if (!registered && !existingRoom) {
    room.code = generateRoomCode(6);
    registered = await persistRoomSnapshot();
  }
  if (!registered) {
    throw new Error('Room code is currently hosted by another device. Choose a different code.');
  }

  const channel = sb.channel(`na_room_${room.code}`, {
    config: { broadcast: { self: false } }
  });

  const emitAll = () => {
    if (closed) return;
    const hostState = sanitizeRoomForClient(room, { isHost: true }) as RoomState;
    handlers.onState(hostState);
    const pubState = buildPublicState();
    void channel.send({ type: 'broadcast', event: 'state', payload: { state: pubState } });
    if (persistTimer !== null) window.clearTimeout(persistTimer);
    persistTimer = window.setTimeout(() => {
      void persistRoomSnapshot().catch(() => {});
    }, 100);
  };

  const emitCheer = (cheer: CheerEvent) => {
    handlers.onCheer?.(cheer);
    void channel.send({ type: 'broadcast', event: 'cheer', payload: { cheer } });
  };

  const processPlayerEvent = (ev: { clientEventId: string; playerId?: string | null; eventType: string; payload?: any }) => {
    if (!ev || !ev.clientEventId || seenEvents.has(ev.clientEventId)) return;
    seenEvents.add(ev.clientEventId);

    if (ev.eventType === 'JOIN') {
      const res = joinPlayer(room, ev.payload || {}, Date.now());
      if (res.error) {
        void channel.send({
          type: 'broadcast',
          event: 'join_ack',
          payload: { clientEventId: ev.clientEventId, error: res.error }
        });
        return;
      }
      joinAcks[ev.clientEventId] = res.player;
      const keys = Object.keys(joinAcks);
      if (keys.length > 30) delete joinAcks[keys[0]];

      void channel.send({
        type: 'broadcast',
        event: 'join_ack',
        payload: { clientEventId: ev.clientEventId, player: res.player, state: buildPublicState() }
      });
      emitAll();
    } else if (ev.eventType === 'ACTION') {
      const act = ev.payload?.action;
      const actPayload = ev.payload?.payload || {};
      const res: any = applyEngineAction(room, act, actPayload, false, ev.playerId || null);
      if (res?.cheer) {
        emitCheer(res.cheer);
      } else if (!res?.error) {
        emitAll();
      }
    }
  };

  channel
    .on('broadcast', { event: 'player_event' }, ({ payload }) => {
      processPlayerEvent(payload);
    })
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'na_game_events', filter: `room_code=eq.${room.code}` },
      ({ new: row }: any) => {
        if (row.id && row.id > lastSeenDbId) lastSeenDbId = row.id;
        processPlayerEvent({
          clientEventId: row.client_event_id,
          playerId: row.player_id,
          eventType: row.event_type,
          payload: row.payload
        });
      }
    );

  await new Promise<void>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('Timed out connecting to Supabase Realtime.')), 10000);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        window.clearTimeout(t);
        handlers.onStatusChange?.('connected');
        resolve();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        handlers.onStatusChange?.('reconnecting');
      }
    });
  });

  // Safety catch-up poll for DB events in case Realtime misses an insert during reconnect
  const catchupPoll = window.setInterval(async () => {
    if (closed) return;
    try {
      const { data } = await sb
        .from('na_game_events')
        .select('id, client_event_id, player_id, event_type, payload')
        .eq('room_code', room.code)
        .gt('id', lastSeenDbId)
        .order('id', { ascending: true })
        .limit(30);
      if (data && data.length) {
        for (const row of data) {
          if (row.id > lastSeenDbId) lastSeenDbId = row.id;
          processPlayerEvent({
            clientEventId: row.client_event_id,
            playerId: row.player_id,
            eventType: row.event_type,
            payload: row.payload
          });
        }
      }
    } catch {
      // ignore transient catchup errors
    }
  }, 2600);

  // Timer tick
  const tick = window.setInterval(() => {
    if (closed) return;
    const now = Date.now();
    if (room.phase === 'QUESTION_ACTIVE') {
      if (room.questionEndsAt && now >= room.questionEndsAt) {
        allAnsweredStamp = null;
        if (revealQuestion(room, now)) emitAll();
      } else if (room.autoReveal && allHumanPlayersAnswered(room)) {
        if (!allAnsweredStamp) allAnsweredStamp = now;
        else if (now - allAnsweredStamp >= 900) {
          allAnsweredStamp = null;
          if (revealQuestion(room, now)) emitAll();
        }
      } else {
        allAnsweredStamp = null;
      }
    }
  }, 400);

  const initialHostState = sanitizeRoomForClient(room, { isHost: true }) as RoomState;
  handlers.onState(initialHostState);

  const connection: SessionConnection = {
    mode: 'supabase',
    code: room.code,
    isHost: true,
    hostSecret: room.hostSecret,
    sendAction: async (action, payload = {}) => {
      const res: any = applyEngineAction(room, action, payload, true, null);
      if (res?.error) {
        handlers.onError?.(res.error);
        throw new Error(res.error);
      }
      if (res?.cheer) emitCheer(res.cheer);
      else emitAll();
    },
    disconnect: () => {
      closed = true;
      window.clearInterval(tick);
      window.clearInterval(catchupPoll);
      if (persistTimer !== null) window.clearTimeout(persistTimer);
      void sb.removeChannel(channel);
    }
  };

  return { code: room.code, hostSecret: room.hostSecret, state: initialHostState, connection };
}

export async function joinSupabaseRoom(
  code: string,
  payload: { name: string; roleId: string; emoji: string; playerId?: string; isGroom?: boolean },
  handlers: ConnectHandlers
): Promise<{ player: Player; state: RoomState; connection: SessionConnection }> {
  const sb = getSupabaseClient();
  const cleanCode = code.toUpperCase().trim();
  let closed = false;

  const { data: roomRow, error: roomErr } = await sb
    .from('na_game_rooms')
    .select('public_state')
    .eq('code', cleanCode)
    .maybeSingle();

  if (roomErr) throw new Error(roomErr.message);
  if (!roomRow) {
    throw new Error('Room not found. Check the 6-character code on the Host screen.');
  }

  const channel = sb.channel(`na_room_${cleanCode}`, {
    config: { broadcast: { self: false } }
  });

  let joinedPlayerId: string | null = null;
  let lastRoundKey = '';
  let localChoice: { roundKey: string; choice: any } | null = null;

  const forwardState = (rawState: any) => {
    if (!rawState) return;
    const rKey = `${rawState.roundIndex}:${rawState.questionIndex}`;
    if (rKey !== lastRoundKey) {
      lastRoundKey = rKey;
      if (rawState.phase === 'QUESTION_ACTIVE') localChoice = null;
    }

    const enriched = { ...rawState } as RoomState;
    if (joinedPlayerId) {
      if (rawState.phase === 'QUESTION_REVEAL' && rawState.lastReveal?.playerResults?.[joinedPlayerId]) {
        enriched.mySubmission = rawState.lastReveal.playerResults[joinedPlayerId];
      } else if (
        rawState.phase === 'QUESTION_ACTIVE' &&
        (rawState.answeredPlayerIds?.includes(joinedPlayerId) || localChoice?.roundKey === rKey)
      ) {
        enriched.mySubmission = {
          choice: localChoice?.choice ?? 0,
          submittedAt: Date.now()
        };
      }
    }
    handlers.onState(enriched);
  };

  const clientEventId = randomId('join');

  let resolveJoin!: (val: { player: Player; state: RoomState }) => void;
  let rejectJoin!: (err: Error) => void;
  const joinPromise = new Promise<{ player: Player; state: RoomState }>((res, rej) => {
    resolveJoin = res;
    rejectJoin = rej;
  });
  let joinSettled = false;

  channel
    .on('broadcast', { event: 'join_ack' }, ({ payload: ack }) => {
      if (ack?.clientEventId !== clientEventId || joinSettled) return;
      joinSettled = true;
      if (ack.error) rejectJoin(new Error(ack.error));
      else resolveJoin({ player: ack.player, state: ack.state });
    })
    .on('broadcast', { event: 'state' }, ({ payload: msg }) => {
      if (msg?.state) {
        if (!joinSettled && msg.state.joinAcks?.[clientEventId]) {
          joinSettled = true;
          resolveJoin({ player: msg.state.joinAcks[clientEventId], state: msg.state });
        }
        forwardState(msg.state);
      }
    })
    .on('broadcast', { event: 'cheer' }, ({ payload: msg }) => {
      if (msg?.cheer) handlers.onCheer?.(msg.cheer);
    })
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'na_game_rooms', filter: `code=eq.${cleanCode}` },
      ({ new: row }: any) => {
        const st = row?.public_state;
        if (!st) return;
        if (!joinSettled && st.joinAcks?.[clientEventId]) {
          joinSettled = true;
          resolveJoin({ player: st.joinAcks[clientEventId], state: st });
        }
        forwardState(st);
      }
    );

  await new Promise<void>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('Timed out connecting to Supabase room.')), 10000);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        window.clearTimeout(t);
        handlers.onStatusChange?.('connected');
        resolve();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        handlers.onStatusChange?.('reconnecting');
      }
    });
  });

  // Dispatch JOIN via both Broadcast (fast) + DB table (guaranteed)
  void channel.send({
    type: 'broadcast',
    event: 'player_event',
    payload: { clientEventId, eventType: 'JOIN', payload }
  });
  await sb.from('na_game_events').insert({
    client_event_id: clientEventId,
    room_code: cleanCode,
    player_id: payload.playerId || null,
    event_type: 'JOIN',
    payload
  });

  // Fallback poll while waiting for Join Ack
  const joinPoll = window.setInterval(async () => {
    if (joinSettled || closed) {
      window.clearInterval(joinPoll);
      return;
    }
    const { data } = await sb.from('na_game_rooms').select('public_state').eq('code', cleanCode).maybeSingle();
    const st = data?.public_state;
    if (st?.joinAcks?.[clientEventId] && !joinSettled) {
      joinSettled = true;
      resolveJoin({ player: st.joinAcks[clientEventId], state: st });
    }
  }, 900);

  const timeoutTimer = window.setTimeout(() => {
    if (!joinSettled) {
      joinSettled = true;
      rejectJoin(new Error('Host screen did not respond in time. Ensure the Host tab is open.'));
    }
  }, 11000);

  let joined: { player: Player; state: RoomState };
  try {
    joined = await joinPromise;
  } finally {
    window.clearInterval(joinPoll);
    window.clearTimeout(timeoutTimer);
  }

  joinedPlayerId = joined.player.id;

  // Gentle backup state poll in case mobile carrier drops realtime temporarily
  const safetyPoll = window.setInterval(async () => {
    if (closed) return;
    try {
      const { data } = await sb.from('na_game_rooms').select('public_state').eq('code', cleanCode).maybeSingle();
      if (data?.public_state) forwardState(data.public_state);
    } catch {
      // ignore
    }
  }, 4000);

  const connection: SessionConnection = {
    mode: 'supabase',
    code: cleanCode,
    isHost: false,
    playerId: joined.player.id,
    sendAction: async (action, actionPayload = {}) => {
      if (action === 'SUBMIT_ANSWER') {
        localChoice = { roundKey: lastRoundKey, choice: actionPayload.choice };
      }
      const evId = randomId('ev');
      const eventEnvelope = {
        clientEventId: evId,
        playerId: joined.player.id,
        eventType: 'ACTION',
        payload: { action, payload: actionPayload }
      };
      void channel.send({
        type: 'broadcast',
        event: 'player_event',
        payload: eventEnvelope
      });
      if (action !== 'SEND_CHEER') {
        const { error } = await sb.from('na_game_events').insert({
          client_event_id: evId,
          room_code: cleanCode,
          player_id: joined.player.id,
          event_type: 'ACTION',
          payload: { action, payload: actionPayload }
        });
        if (error) {
          handlers.onError?.(error.message);
          throw new Error(error.message);
        }
      }
    },
    disconnect: () => {
      closed = true;
      window.clearInterval(safetyPoll);
      void sb.removeChannel(channel);
    }
  };

  return { player: joined.player, state: joined.state, connection };
}

// =========================================================================
// 3. P2P MODE (PeerJS WebRTC Fallback)
// =========================================================================

export async function createP2PHostSession(
  preferredCode: string | undefined,
  handlers: ConnectHandlers
): Promise<{ code: string; state: RoomState; connection: SessionConnection }> {
  const room = createEngineRoom((preferredCode || null) as any);
  const peerId = `na-bachelor-${room.code}`;
  const peer = new Peer(peerId);
  const conns = new Map<DataConnection, { playerId: string | null }>();
  let allAnsweredStamp: number | null = null;

  await new Promise<void>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('Timed out opening P2P room. Try again or use Server/Supabase mode.')), 10000);
    peer.once('open', () => {
      window.clearTimeout(t);
      resolve();
    });
    peer.once('error', (err) => {
      window.clearTimeout(t);
      reject(err);
    });
  });

  const emitAll = () => {
    handlers.onState(sanitizeRoomForClient(room, { isHost: true }) as RoomState);
    for (const [conn, meta] of conns.entries()) {
      if (conn.open) {
        conn.send({
          type: 'STATE',
          state: sanitizeRoomForClient(room, { isHost: false, playerId: meta.playerId as any })
        });
      }
    }
  };

  const emitCheer = (cheer: CheerEvent) => {
    handlers.onCheer?.(cheer);
    for (const conn of conns.keys()) {
      if (conn.open) conn.send({ type: 'CHEER', cheer });
    }
  };

  peer.on('connection', (conn) => {
    conns.set(conn, { playerId: null });
    conn.on('data', (raw: any) => {
      if (!raw || typeof raw !== 'object') return;
      if (raw.type === 'JOIN') {
        const res = joinPlayer(room, raw.payload || {}, Date.now());
        if (res.error) {
          conn.send({ type: 'JOIN_ERROR', error: res.error });
          return;
        }
        conns.set(conn, { playerId: res.player.id });
        conn.send({
          type: 'JOINED',
          player: res.player,
          reconnected: res.reconnected,
          state: sanitizeRoomForClient(room, { isHost: false, playerId: res.player.id })
        });
        emitAll();
      } else if (raw.type === 'ACTION') {
        const meta = conns.get(conn);
        const res: any = applyEngineAction(room, raw.action, raw.payload || {}, false, meta?.playerId || null);
        if (res?.error) {
          conn.send({ type: 'ERROR', error: res.error });
        } else if (res?.cheer) {
          emitCheer(res.cheer);
        } else {
          emitAll();
        }
      }
    });
    conn.on('close', () => {
      const meta = conns.get(conn);
      conns.delete(conn);
      if (meta?.playerId) {
        setPlayerConnection(room, meta.playerId, false);
        emitAll();
      }
    });
  });

  const tick = window.setInterval(() => {
    const now = Date.now();
    if (room.phase === 'QUESTION_ACTIVE') {
      if (room.questionEndsAt && now >= room.questionEndsAt) {
        allAnsweredStamp = null;
        if (revealQuestion(room, now)) emitAll();
      } else if (room.autoReveal && allHumanPlayersAnswered(room)) {
        if (!allAnsweredStamp) allAnsweredStamp = now;
        else if (now - allAnsweredStamp >= 900) {
          allAnsweredStamp = null;
          if (revealQuestion(room, now)) emitAll();
        }
      } else {
        allAnsweredStamp = null;
      }
    }
  }, 400);

  handlers.onStatusChange?.('connected');
  const initialState = sanitizeRoomForClient(room, { isHost: true }) as RoomState;
  handlers.onState(initialState);

  const connection: SessionConnection = {
    mode: 'p2p',
    code: room.code,
    isHost: true,
    sendAction: async (action, payload = {}) => {
      const res: any = applyEngineAction(room, action, payload, true, null);
      if (res?.error) {
        handlers.onError?.(res.error);
        throw new Error(res.error);
      }
      if (res?.cheer) emitCheer(res.cheer);
      else emitAll();
    },
    disconnect: () => {
      window.clearInterval(tick);
      for (const c of conns.keys()) c.close();
      peer.destroy();
    }
  };

  return { code: room.code, state: initialState, connection };
}

export async function joinP2PRoom(
  code: string,
  payload: { name: string; roleId: string; emoji: string; playerId?: string; isGroom?: boolean },
  handlers: ConnectHandlers
): Promise<{ player: Player; state: RoomState; connection: SessionConnection }> {
  const cleanCode = code.toUpperCase().trim();
  const peer = new Peer();

  await new Promise<void>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('Could not connect to P2P network.')), 10000);
    peer.once('open', () => {
      window.clearTimeout(t);
      resolve();
    });
    peer.once('error', (err) => {
      window.clearTimeout(t);
      reject(err);
    });
  });

  const conn = peer.connect(`na-bachelor-${cleanCode}`, { reliable: true });

  const joinResult = await new Promise<{ player: Player; state: RoomState }>((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error('Host room not reachable. Verify the Room Code and keep Host screen open.')), 10000);
    conn.once('open', () => {
      conn.send({ type: 'JOIN', payload });
    });
    conn.on('data', (raw: any) => {
      if (!raw || typeof raw !== 'object') return;
      if (raw.type === 'JOINED') {
        window.clearTimeout(t);
        resolve({ player: raw.player, state: raw.state });
      } else if (raw.type === 'JOIN_ERROR') {
        window.clearTimeout(t);
        reject(new Error(raw.error || 'Join rejected.'));
      } else if (raw.type === 'STATE' && raw.state) {
        handlers.onState(raw.state);
      } else if (raw.type === 'CHEER' && raw.cheer) {
        handlers.onCheer?.(raw.cheer);
      } else if (raw.type === 'ERROR' && raw.error) {
        handlers.onError?.(raw.error);
      }
    });
    conn.once('error', (err) => {
      window.clearTimeout(t);
      reject(err);
    });
  });

  conn.on('close', () => {
    handlers.onStatusChange?.('reconnecting', 'Host disconnected');
  });

  handlers.onStatusChange?.('connected');

  const connection: SessionConnection = {
    mode: 'p2p',
    code: cleanCode,
    isHost: false,
    playerId: joinResult.player.id,
    sendAction: async (action, actionPayload = {}) => {
      conn.send({ type: 'ACTION', action, payload: actionPayload });
    },
    disconnect: () => {
      conn.close();
      peer.destroy();
    }
  };

  return { player: joinResult.player, state: joinResult.state, connection };
}
