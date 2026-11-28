import {
  EVENT_META,
  GROOMSMAN_ROLES,
  ROUND_DEFS,
  DEFAULT_TRIVIA_QUESTIONS,
  DEFAULT_MOST_LIKELY_QUESTIONS,
  DEFAULT_HOTSEAT_QUESTIONS,
  INITIAL_FELICITATIONS
} from './gameData.mjs';

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function randomId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

export function generateRoomCode(length = 6) {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function createRoom(customCode = null, hostSecret = null) {
  const code = (customCode || generateRoomCode(6)).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || generateRoomCode(6);
  const now = Date.now();
  return {
    code,
    hostSecret: hostSecret || randomId('host'),
    createdAt: now,
    updatedAt: now,
    phase: 'LOBBY', // LOBBY | ROUND_INTRO | QUESTION_ACTIVE | QUESTION_REVEAL | LEADERBOARD | FELICITATIONS | FINAL_PODIUM
    roundIndex: 0,
    questionIndex: 0,
    questionStartedAt: null,
    questionEndsAt: null,
    autoReveal: true,
    soundMuted: false,
    players: {},
    submissions: {},
    groomChoices: {},
    mostLikelyReceivedCounts: {},
    felicitations: deepClone(INITIAL_FELICITATIONS),
    cheers: [],
    lastReveal: null,
    questions: {
      trivia: deepClone(DEFAULT_TRIVIA_QUESTIONS),
      mostLikely: deepClone(DEFAULT_MOST_LIKELY_QUESTIONS),
      hotSeat: deepClone(DEFAULT_HOTSEAT_QUESTIONS)
    }
  };
}

export function getRoundQuestions(room, roundIndex = room.roundIndex) {
  if (roundIndex === 0) return room.questions.trivia;
  if (roundIndex === 1) return room.questions.mostLikely;
  if (roundIndex === 2) return room.questions.hotSeat;
  return [];
}

export function getMostLikelyCandidates(room) {
  const players = Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt);
  const hasJoinedGroom = players.some((p) => p.isGroom);
  const list = players.map((p) => ({
    id: p.id,
    name: p.name,
    emoji: p.emoji,
    isGroom: p.isGroom,
    isDefaultGroom: false
  }));
  if (!hasJoinedGroom) {
    list.unshift({
      id: 'GROOM_ABDULAZEEZ',
      name: `${EVENT_META.groom} (The Groom)`,
      emoji: '👑',
      isGroom: true,
      isDefaultGroom: true
    });
  }
  return list;
}

export function joinPlayer(room, payload = {}, now = Date.now()) {
  const rawName = String(payload.name || '').trim().slice(0, 24);
  if (!rawName) {
    return { error: 'Please enter your name or nickname.' };
  }
  const roleObj = GROOMSMAN_ROLES.find((r) => r.id === payload.roleId) || GROOMSMAN_ROLES[1];
  const emoji = String(payload.emoji || roleObj.emoji || '🎉').slice(0, 4);

  // Reconnect by playerId
  if (payload.playerId && room.players[payload.playerId]) {
    const existing = room.players[payload.playerId];
    existing.name = rawName;
    existing.roleId = roleObj.id;
    existing.emoji = emoji;
    existing.connected = true;
    existing.isBot = false;
    room.updatedAt = now;
    return { player: existing, reconnected: true };
  }

  // Reconnect by matching disconnected player name
  const normalized = rawName.toLowerCase();
  const disconnectedMatch = Object.values(room.players).find(
    (p) => !p.isBot && !p.connected && p.name.toLowerCase() === normalized
  );
  if (disconnectedMatch) {
    disconnectedMatch.roleId = roleObj.id;
    disconnectedMatch.emoji = emoji;
    disconnectedMatch.connected = true;
    room.updatedAt = now;
    return { player: disconnectedMatch, reconnected: true };
  }

  // Ensure unique display name if duplicate active name
  let finalName = rawName;
  const activeNames = new Set(Object.values(room.players).map((p) => p.name.toLowerCase()));
  if (activeNames.has(finalName.toLowerCase())) {
    let suffix = 2;
    while (activeNames.has(`${rawName} ${suffix}`.toLowerCase())) {
      suffix++;
    }
    finalName = `${rawName} ${suffix}`.slice(0, 24);
  }

  const someoneIsGroom = Object.values(room.players).some((p) => p.isGroom);
  const wantsGroom = Boolean(payload.isGroom || roleObj.id === 'groom');
  const isGroom = wantsGroom && !someoneIsGroom;

  const id = randomId('p');
  const player = {
    id,
    name: finalName,
    roleId: isGroom ? 'groom' : roleObj.id === 'groom' ? 'bestman' : roleObj.id,
    emoji: isGroom ? '👑' : emoji,
    isGroom,
    isBot: false,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    hotSeatMatches: 0,
    mostLikelyWins: 0,
    connected: true,
    joinedAt: now
  };

  room.players[id] = player;
  room.updatedAt = now;
  return { player, reconnected: false };
}

export function setPlayerConnection(room, playerId, connected, now = Date.now()) {
  if (playerId && room.players[playerId]) {
    room.players[playerId].connected = Boolean(connected);
    room.updatedAt = now;
  }
}

export function setGroomPlayer(room, playerId, now = Date.now()) {
  for (const p of Object.values(room.players)) {
    p.isGroom = p.id === playerId;
    if (p.isGroom) {
      p.roleId = 'groom';
      p.emoji = '👑';
    } else if (p.roleId === 'groom') {
      p.roleId = 'bestman';
      p.emoji = '🤵';
    }
  }
  room.updatedAt = now;
}

export function kickPlayer(room, playerId, now = Date.now()) {
  if (room.players[playerId]) {
    delete room.players[playerId];
    room.updatedAt = now;
  }
}

export function addDemoBots(room, now = Date.now()) {
  const samples = [
    { name: 'Tunde (Demo)', roleId: 'bestman', emoji: '🤵' },
    { name: 'Sadiq (Demo)', roleId: 'jollof', emoji: '🍛' },
    { name: 'Ibrahim (Demo)', roleId: 'hypeman', emoji: '🎤' }
  ];
  const added = [];
  for (const s of samples) {
    const exists = Object.values(room.players).some((p) => p.name === s.name);
    if (!exists) {
      const id = randomId('bot');
      const bot = {
        id,
        name: s.name,
        roleId: s.roleId,
        emoji: s.emoji,
        isGroom: false,
        isBot: true,
        score: 0,
        streak: 0,
        bestStreak: 0,
        correctCount: 0,
        hotSeatMatches: 0,
        mostLikelyWins: 0,
        connected: true,
        joinedAt: now + added.length
      };
      room.players[id] = bot;
      added.push(bot);
    }
  }
  room.updatedAt = now;
  return added;
}

export function clearDemoBots(room, now = Date.now()) {
  for (const [id, p] of Object.entries(room.players)) {
    if (p.isBot) delete room.players[id];
  }
  room.updatedAt = now;
}

export function startRound(room, roundIndex, now = Date.now()) {
  const idx = Math.max(0, Math.min(3, Number(roundIndex) || 0));
  room.roundIndex = idx;
  room.questionIndex = 0;
  room.questionStartedAt = null;
  room.questionEndsAt = null;
  room.lastReveal = null;
  room.phase = idx === 3 ? 'FELICITATIONS' : 'ROUND_INTRO';
  room.updatedAt = now;
}

export function startQuestion(room, questionIndex = 0, now = Date.now()) {
  const questions = getRoundQuestions(room, room.roundIndex);
  if (!questions.length) {
    room.phase = 'FELICITATIONS';
    room.updatedAt = now;
    return;
  }
  const qIdx = Math.max(0, Math.min(questions.length - 1, Number(questionIndex) || 0));
  const q = questions[qIdx];
  const limitMs = Math.max(8, Number(q.timeLimitSec) || 20) * 1000;

  room.questionIndex = qIdx;
  room.phase = 'QUESTION_ACTIVE';
  room.questionStartedAt = now;
  room.questionEndsAt = now + limitMs;
  room.lastReveal = null;

  const key = `${room.roundIndex}:${qIdx}`;
  room.submissions[key] = {};
  if (room.roundIndex === 2) {
    delete room.groomChoices[String(qIdx)];
  }
  room.updatedAt = now;

  // Populate demo bot answers automatically if bots exist
  simulateBotSubmissions(room, now);
}

export function simulateBotSubmissions(room, now = Date.now()) {
  if (room.phase !== 'QUESTION_ACTIVE') return;
  const bots = Object.values(room.players).filter((p) => p.isBot);
  if (!bots.length) return;

  const key = `${room.roundIndex}:${room.questionIndex}`;
  if (!room.submissions[key]) room.submissions[key] = {};
  const questions = getRoundQuestions(room, room.roundIndex);
  const q = questions[room.questionIndex];
  if (!q) return;

  for (const bot of bots) {
    if (room.submissions[key][bot.id]) continue;
    let choice;
    if (room.roundIndex === 0) {
      // 65% chance bot gets right answer for lively competition
      choice = Math.random() < 0.65 ? q.correctIndex : Math.floor(Math.random() * q.options.length);
    } else if (room.roundIndex === 1) {
      const candidates = getMostLikelyCandidates(room);
      choice = candidates[Math.floor(Math.random() * candidates.length)]?.id;
    } else if (room.roundIndex === 2) {
      choice = Math.floor(Math.random() * q.options.length);
    }
    if (choice !== undefined) {
      room.submissions[key][bot.id] = {
        choice,
        submittedAt: now + Math.floor(Math.random() * 4500)
      };
    }
  }
}

export function submitAnswer(room, playerId, choice, now = Date.now()) {
  if (room.phase !== 'QUESTION_ACTIVE') {
    return { error: 'Question is not currently active.' };
  }
  const player = room.players[playerId];
  if (!player) {
    return { error: 'Player not found in room.' };
  }
  const questions = getRoundQuestions(room, room.roundIndex);
  const q = questions[room.questionIndex];
  if (!q) return { error: 'Question not found.' };

  const key = `${room.roundIndex}:${room.questionIndex}`;
  if (!room.submissions[key]) room.submissions[key] = {};

  if (room.roundIndex === 0) {
    const idx = Number(choice);
    if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) {
      return { error: 'Invalid option.' };
    }
    room.submissions[key][playerId] = { choice: idx, submittedAt: now };
  } else if (room.roundIndex === 1) {
    const candidates = getMostLikelyCandidates(room);
    const valid = candidates.some((c) => c.id === String(choice));
    if (!valid) return { error: 'Invalid candidate.' };
    room.submissions[key][playerId] = { choice: String(choice), submittedAt: now };
  } else if (room.roundIndex === 2) {
    const idx = Number(choice);
    if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) {
      return { error: 'Invalid option.' };
    }
    if (player.isGroom) {
      room.groomChoices[String(room.questionIndex)] = idx;
      room.submissions[key][playerId] = { choice: idx, submittedAt: now, isGroomPick: true };
    } else {
      room.submissions[key][playerId] = { choice: idx, submittedAt: now };
    }
  }

  room.updatedAt = now;
  return { ok: true };
}

export function setGroomChoiceByHost(room, choiceIndex, now = Date.now()) {
  if (room.roundIndex !== 2) return { error: 'Not in Groom Hot Seat round.' };
  const q = room.questions.hotSeat[room.questionIndex];
  if (!q) return { error: 'Question not found.' };
  const idx = Number(choiceIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) {
    return { error: 'Invalid option index.' };
  }
  room.groomChoices[String(room.questionIndex)] = idx;

  // If currently in QUESTION_REVEAL and previously no groom pick was set, retroactively score!
  if (room.phase === 'QUESTION_REVEAL' && room.lastReveal && room.lastReveal.groomChoice === null) {
    scoreHotSeatSubmissions(room, idx, now);
  }
  room.updatedAt = now;
  return { ok: true };
}

function scoreHotSeatSubmissions(room, groomChoice, now) {
  const q = room.questions.hotSeat[room.questionIndex];
  const key = `2:${room.questionIndex}`;
  const subs = room.submissions[key] || {};
  const totalDuration = Math.max(1000, (room.questionEndsAt || now) - (room.questionStartedAt || now - 15000));
  const counts = new Array(q.options.length).fill(0);
  let matchedCount = 0;

  const playerResults = {};
  for (const player of Object.values(room.players)) {
    const sub = subs[player.id];
    if (player.isGroom) {
      if (sub || groomChoice !== null) {
        if (!sub) {
          subs[player.id] = { choice: groomChoice, submittedAt: now, isGroomPick: true };
        }
        subs[player.id].pointsAwarded = 500;
        subs[player.id].correct = true;
        player.score += 500;
        playerResults[player.id] = { choice: subs[player.id].choice, pointsAwarded: 500, correct: true };
      }
      continue;
    }

    if (sub && Number.isInteger(sub.choice) && sub.choice >= 0 && sub.choice < counts.length) {
      counts[sub.choice] += 1;
    }

    if (groomChoice !== null && sub && sub.choice === groomChoice) {
      const remainingMs = Math.max(0, (room.questionEndsAt || now) - sub.submittedAt);
      const speedBonus = Math.round(200 * Math.min(1, remainingMs / totalDuration));
      const pts = 1000 + speedBonus;
      player.score += pts;
      player.hotSeatMatches += 1;
      player.streak += 1;
      player.bestStreak = Math.max(player.bestStreak, player.streak);
      sub.pointsAwarded = pts;
      sub.correct = true;
      matchedCount += 1;
      playerResults[player.id] = { choice: sub.choice, pointsAwarded: pts, correct: true };
    } else {
      player.streak = 0;
      if (sub) {
        sub.pointsAwarded = 0;
        sub.correct = false;
        playerResults[player.id] = { choice: sub.choice, pointsAwarded: 0, correct: false };
      }
    }
  }

  room.lastReveal = {
    roundIndex: 2,
    questionIndex: room.questionIndex,
    groomChoice,
    counts,
    matchedCount,
    totalSubmissions: Object.keys(subs).length,
    playerResults
  };
}

export function allHumanPlayersAnswered(room) {
  if (room.phase !== 'QUESTION_ACTIVE') return false;
  const key = `${room.roundIndex}:${room.questionIndex}`;
  const subs = room.submissions[key] || {};
  const activeHumans = Object.values(room.players).filter((p) => !p.isBot && p.connected);
  if (activeHumans.length === 0) return false;
  const everyoneAnswered = activeHumans.every((p) => Boolean(subs[p.id]));
  if (!everyoneAnswered) return false;
  if (room.roundIndex === 2) {
    const hasGroomChoice = room.groomChoices[String(room.questionIndex)] !== undefined;
    return hasGroomChoice;
  }
  return true;
}

export function revealQuestion(room, now = Date.now()) {
  if (room.phase !== 'QUESTION_ACTIVE') return false;
  const key = `${room.roundIndex}:${room.questionIndex}`;
  const subs = room.submissions[key] || {};
  const questions = getRoundQuestions(room, room.roundIndex);
  const q = questions[room.questionIndex];
  if (!q) return false;

  if (room.roundIndex === 0) {
    const totalDuration = Math.max(1000, (room.questionEndsAt || now) - (room.questionStartedAt || now - 15000));
    const counts = new Array(q.options.length).fill(0);
    let correctPlayers = 0;
    const playerResults = {};

    for (const player of Object.values(room.players)) {
      const sub = subs[player.id];
      if (sub && Number.isInteger(sub.choice) && sub.choice >= 0 && sub.choice < counts.length) {
        counts[sub.choice] += 1;
      }
      if (sub && sub.choice === q.correctIndex) {
        player.streak += 1;
        player.bestStreak = Math.max(player.bestStreak, player.streak);
        player.correctCount += 1;
        const remainingMs = Math.max(0, (room.questionEndsAt || now) - sub.submittedAt);
        const speedBonus = Math.round(300 * Math.min(1, remainingMs / totalDuration));
        const streakBonus = Math.min(3, Math.max(0, player.streak - 1)) * 100;
        const pts = 700 + speedBonus + streakBonus;
        player.score += pts;
        sub.pointsAwarded = pts;
        sub.correct = true;
        correctPlayers += 1;
        playerResults[player.id] = { choice: sub.choice, pointsAwarded: pts, correct: true };
      } else {
        player.streak = 0;
        if (sub) {
          sub.pointsAwarded = 0;
          sub.correct = false;
          playerResults[player.id] = { choice: sub.choice, pointsAwarded: 0, correct: false };
        }
      }
    }

    room.lastReveal = {
      roundIndex: 0,
      questionIndex: room.questionIndex,
      correctIndex: q.correctIndex,
      explanation: q.explanation || '',
      counts,
      correctPlayers,
      totalSubmissions: Object.keys(subs).length,
      playerResults
    };
  } else if (room.roundIndex === 1) {
    const candidates = getMostLikelyCandidates(room);
    const voteMap = {};
    for (const c of candidates) voteMap[c.id] = 0;

    for (const sub of Object.values(subs)) {
      if (sub && voteMap[sub.choice] !== undefined) {
        voteMap[sub.choice] += 1;
      }
    }

    const maxVotes = Math.max(0, ...Object.values(voteMap));
    const winningIds = maxVotes > 0 ? Object.keys(voteMap).filter((id) => voteMap[id] === maxVotes) : [];
    const playerResults = {};

    for (const player of Object.values(room.players)) {
      const sub = subs[player.id];
      if (sub && winningIds.includes(sub.choice)) {
        player.score += 600;
        player.mostLikelyWins += 1;
        sub.pointsAwarded = 600;
        sub.correct = true;
        playerResults[player.id] = { choice: sub.choice, pointsAwarded: 600, correct: true };
      } else if (sub) {
        sub.pointsAwarded = 0;
        sub.correct = false;
        playerResults[player.id] = { choice: sub.choice, pointsAwarded: 0, correct: false };
      }
    }

    for (const winId of winningIds) {
      if (room.players[winId]) {
        room.players[winId].score += 300;
      }
      room.mostLikelyReceivedCounts[winId] = (room.mostLikelyReceivedCounts[winId] || 0) + 1;
    }

    room.lastReveal = {
      roundIndex: 1,
      questionIndex: room.questionIndex,
      candidates: candidates.map((c) => ({ ...c, votes: voteMap[c.id] || 0 })),
      winningIds,
      maxVotes,
      totalSubmissions: Object.keys(subs).length,
      playerResults
    };
  } else if (room.roundIndex === 2) {
    const rawGroomChoice = room.groomChoices[String(room.questionIndex)];
    const groomChoice = rawGroomChoice !== undefined && rawGroomChoice !== null ? Number(rawGroomChoice) : null;
    scoreHotSeatSubmissions(room, groomChoice, now);
  }

  room.phase = 'QUESTION_REVEAL';
  room.updatedAt = now;
  return true;
}

export function nextStep(room, now = Date.now()) {
  if (room.phase === 'LOBBY') {
    startRound(room, 0, now);
    return;
  }
  if (room.phase === 'ROUND_INTRO') {
    if (room.roundIndex === 3) {
      room.phase = 'FELICITATIONS';
      room.updatedAt = now;
    } else {
      startQuestion(room, 0, now);
    }
    return;
  }
  if (room.phase === 'QUESTION_ACTIVE') {
    revealQuestion(room, now);
    return;
  }
  if (room.phase === 'QUESTION_REVEAL') {
    const questions = getRoundQuestions(room, room.roundIndex);
    if (room.questionIndex + 1 < questions.length) {
      startQuestion(room, room.questionIndex + 1, now);
    } else {
      room.phase = 'LEADERBOARD';
      room.updatedAt = now;
    }
    return;
  }
  if (room.phase === 'LEADERBOARD') {
    if (room.roundIndex < 3) {
      startRound(room, room.roundIndex + 1, now);
    } else {
      room.phase = 'FINAL_PODIUM';
      room.updatedAt = now;
    }
    return;
  }
  if (room.phase === 'FELICITATIONS') {
    room.phase = 'FINAL_PODIUM';
    room.updatedAt = now;
  }
}

export function addFelicitation(room, payload = {}, now = Date.now()) {
  const message = String(payload.message || '').trim().slice(0, 420);
  if (message.length < 2) return { error: 'Please write a short message for Nafisa & AbdulAzeez.' };

  const player = payload.playerId ? room.players[payload.playerId] : null;
  const authorId = player ? player.id : 'host';
  const authorName = player ? player.name : String(payload.authorName || EVENT_META.creatorName).trim().slice(0, 32);
  const authorEmoji = player ? player.emoji : String(payload.authorEmoji || '✨').slice(0, 4);
  const tag = String(payload.tag || 'Prayers & Barakah').slice(0, 32);

  if (player) {
    const countByPlayer = room.felicitations.filter((f) => f.authorId === player.id).length;
    if (countByPlayer >= 8) {
      return { error: 'You have posted 8 wishes already—save room for the other brothers!' };
    }
    if (countByPlayer === 0) {
      player.score += 500;
    }
  }

  const item = {
    id: randomId('fel'),
    authorId,
    authorName,
    authorEmoji,
    tag,
    message,
    createdAt: now,
    pinned: false,
    spotlighted: false,
    reactions: { heart: 0, fire: 0, pray: 0, laugh: 0 }
  };

  room.felicitations.unshift(item);
  room.updatedAt = now;
  return { item };
}

export function reactFelicitation(room, felicitationId, reactionKey, now = Date.now()) {
  const allowed = ['heart', 'fire', 'pray', 'laugh'];
  if (!allowed.includes(reactionKey)) return;
  const target = room.felicitations.find((f) => f.id === felicitationId);
  if (target) {
    target.reactions[reactionKey] = (target.reactions[reactionKey] || 0) + 1;
    room.updatedAt = now;
  }
}

export function spotlightFelicitation(room, felicitationId, now = Date.now()) {
  for (const f of room.felicitations) {
    f.spotlighted = f.id === felicitationId;
  }
  room.updatedAt = now;
}

export function sendCheer(room, playerId, emoji, now = Date.now()) {
  const player = room.players[playerId];
  const cheer = {
    id: randomId('chr'),
    playerName: player ? player.name : 'Groomsman',
    emoji: String(emoji || '🎉').slice(0, 4),
    ts: now
  };
  room.cheers = [...room.cheers.filter((c) => now - c.ts < 8000), cheer].slice(-24);
  room.updatedAt = now;
  return cheer;
}

export function updateQuestions(room, questionsPayload, now = Date.now()) {
  if (questionsPayload?.trivia && Array.isArray(questionsPayload.trivia) && questionsPayload.trivia.length > 0) {
    room.questions.trivia = questionsPayload.trivia;
  }
  if (questionsPayload?.mostLikely && Array.isArray(questionsPayload.mostLikely) && questionsPayload.mostLikely.length > 0) {
    room.questions.mostLikely = questionsPayload.mostLikely;
  }
  if (questionsPayload?.hotSeat && Array.isArray(questionsPayload.hotSeat) && questionsPayload.hotSeat.length > 0) {
    room.questions.hotSeat = questionsPayload.hotSeat;
  }
  room.updatedAt = now;
}

export function resetGameKeepPlayers(room, now = Date.now()) {
  room.phase = 'LOBBY';
  room.roundIndex = 0;
  room.questionIndex = 0;
  room.questionStartedAt = null;
  room.questionEndsAt = null;
  room.submissions = {};
  room.groomChoices = {};
  room.mostLikelyReceivedCounts = {};
  room.lastReveal = null;
  for (const p of Object.values(room.players)) {
    p.score = 0;
    p.streak = 0;
    p.bestStreak = 0;
    p.correctCount = 0;
    p.hotSeatMatches = 0;
    p.mostLikelyWins = 0;
  }
  room.updatedAt = now;
}

export function getLeaderboard(room) {
  return Object.values(room.players)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const bStat = b.correctCount + b.hotSeatMatches + b.mostLikelyWins;
      const aStat = a.correctCount + a.hotSeatMatches + a.mostLikelyWins;
      if (bStat !== aStat) return bStat - aStat;
      return a.joinedAt - b.joinedAt;
    })
    .map((p, idx) => ({ ...p, rank: idx + 1 }));
}

export function computeSuperlatives(room) {
  const players = getLeaderboard(room);
  if (players.length === 0) return [];
  const awards = [];
  awards.push({
    title: 'Champion of the Night',
    emoji: '🏆',
    winner: players[0],
    stat: `${players[0].score.toLocaleString()} pts`
  });

  const bestTrivia = [...players].sort((a, b) => b.correctCount - a.correctCount || b.bestStreak - a.bestStreak)[0];
  if (bestTrivia && bestTrivia.correctCount > 0) {
    awards.push({
      title: 'Trivia Sharpest Mind',
      emoji: '⚡',
      winner: bestTrivia,
      stat: `${bestTrivia.correctCount} correct · ${bestTrivia.bestStreak}x streak`
    });
  }

  const bestHotSeat = [...players].filter((p) => !p.isGroom).sort((a, b) => b.hotSeatMatches - a.hotSeatMatches)[0];
  if (bestHotSeat && bestHotSeat.hotSeatMatches > 0) {
    awards.push({
      title: "AbdulAzeez's Mind-Reader",
      emoji: '🧠',
      winner: bestHotSeat,
      stat: `${bestHotSeat.hotSeatMatches} groom matches`
    });
  }

  const mostVotedId = Object.entries(room.mostLikelyReceivedCounts || {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  const squadLegend = mostVotedId ? room.players[mostVotedId] : null;
  if (squadLegend) {
    awards.push({
      title: 'Squad Spotlight Legend',
      emoji: '🎯',
      winner: squadLegend,
      stat: `${room.mostLikelyReceivedCounts[mostVotedId]}x voted #1`
    });
  }
  return awards;
}

export function sanitizeRoomForClient(room, { isHost = false, playerId = null } = {}) {
  const questions = getRoundQuestions(room, room.roundIndex);
  const rawQ = questions[room.questionIndex] || null;

  let currentQuestion = null;
  if (rawQ) {
    currentQuestion = deepClone(rawQ);
    if (!isHost && room.phase === 'QUESTION_ACTIVE') {
      delete currentQuestion.correctIndex;
      delete currentQuestion.explanation;
    }
  }

  const key = `${room.roundIndex}:${room.questionIndex}`;
  const subs = room.submissions[key] || {};
  const player = playerId ? room.players[playerId] || null : null;
  const mySubmission = playerId && subs[playerId] ? subs[playerId] : null;

  const hasGroomPicked = room.roundIndex === 2 && room.groomChoices[String(room.questionIndex)] !== undefined;
  const myGroomChoice =
    room.roundIndex === 2 && (isHost || player?.isGroom || room.phase === 'QUESTION_REVEAL')
      ? room.groomChoices[String(room.questionIndex)] ?? null
      : null;

  const leaderboard = getLeaderboard(room);
  const playersList = Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt);

  return {
    code: room.code,
    phase: room.phase,
    roundIndex: room.roundIndex,
    roundMeta: ROUND_DEFS[room.roundIndex] || ROUND_DEFS[0],
    questionIndex: room.questionIndex,
    totalQuestionsInRound: questions.length,
    questionStartedAt: room.questionStartedAt,
    questionEndsAt: room.questionEndsAt,
    serverNow: Date.now(),
    autoReveal: room.autoReveal,
    soundMuted: room.soundMuted,
    currentQuestion,
    candidates: room.roundIndex === 1 ? getMostLikelyCandidates(room) : [],
    players: playersList,
    leaderboard,
    answeredPlayerIds: Object.keys(subs),
    hasGroomPicked,
    myGroomChoice,
    mySubmission,
    lastReveal: room.lastReveal,
    felicitations: room.felicitations,
    cheers: room.cheers.filter((c) => Date.now() - c.ts < 8000),
    superlatives: room.phase === 'FINAL_PODIUM' ? computeSuperlatives(room) : [],
    questions: isHost ? room.questions : undefined,
    hasJoinedGroom: playersList.some((p) => p.isGroom)
  };
}
