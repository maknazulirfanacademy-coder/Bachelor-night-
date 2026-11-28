import assert from 'node:assert/strict';
import {
  createRoom,
  joinPlayer,
  startRound,
  startQuestion,
  submitAnswer,
  setGroomChoiceByHost,
  revealQuestion,
  nextStep,
  addFelicitation,
  reactFelicitation,
  sanitizeRoomForClient,
  getLeaderboard
} from '../shared/gameEngine.mjs';

// 1. Create room and join friends + groom
const room = createRoom('NA2026');
assert.equal(room.code, 'NA2026');
assert.equal(room.phase, 'LOBBY');

const { player: p1 } = joinPlayer(room, { name: 'Quadri', roleId: 'bestman', emoji: '🤵' }, 1000);
const { player: p2 } = joinPlayer(room, { name: 'Tunde', roleId: 'jollof', emoji: '🍛' }, 1001);
const { player: groom } = joinPlayer(room, { name: 'AbdulAzeez', roleId: 'groom', emoji: '👑' }, 1002);

assert.equal(groom.isGroom, true);
assert.equal(p1.isGroom, false);

// 2. Round 1 Trivia: verify sanitization hides correctIndex while active
startRound(room, 0, 2000);
assert.equal(room.phase, 'ROUND_INTRO');
startQuestion(room, 0, 3000);
assert.equal(room.phase, 'QUESTION_ACTIVE');

const playerView = sanitizeRoomForClient(room, { isHost: false, playerId: p1.id });
assert.equal(playerView.currentQuestion.correctIndex, undefined);
const hostView = sanitizeRoomForClient(room, { isHost: true });
assert.equal(typeof hostView.currentQuestion.correctIndex, 'number');

// Submit answers (p1 right, p2 wrong)
const q0 = room.questions.trivia[0];
submitAnswer(room, p1.id, q0.correctIndex, 4000);
submitAnswer(room, p2.id, (q0.correctIndex + 1) % 4, 5000);
revealQuestion(room, 6000);
assert.equal(room.phase, 'QUESTION_REVEAL');
assert.ok(room.players[p1.id].score >= 700);
assert.equal(room.players[p2.id].score, 0);

// 3. Round 2 Most Likely To
startRound(room, 1, 7000);
startQuestion(room, 0, 8000);
submitAnswer(room, p1.id, p2.id, 9000);
submitAnswer(room, p2.id, p2.id, 9500);
submitAnswer(room, groom.id, p1.id, 10000);
revealQuestion(room, 11000);
assert.equal(room.lastReveal.winningIds[0], p2.id);
assert.equal(room.players[p2.id].score, 600 + 300); // consensus vote + spotlight bonus

// 4. Round 3 Groom Hot Seat (Groom picks choice 2; p1 matches, p2 misses)
startRound(room, 2, 12000);
startQuestion(room, 0, 13000);
submitAnswer(room, groom.id, 2, 13500);
submitAnswer(room, p1.id, 2, 14000);
submitAnswer(room, p2.id, 1, 14500);

// Sanitization must NOT leak groom's pick to p1 while active
const activePlayerView = sanitizeRoomForClient(room, { isHost: false, playerId: p1.id });
assert.equal(activePlayerView.myGroomChoice, null);
assert.equal(activePlayerView.hasGroomPicked, true);

revealQuestion(room, 15000);
assert.equal(room.lastReveal.groomChoice, 2);
assert.ok(room.players[p1.id].hotSeatMatches === 1);
assert.equal(room.players[groom.id].score, 500);

// Test retroactive scoring when host sets groom choice after reveal
startQuestion(room, 1, 16000);
submitAnswer(room, p1.id, 0, 16500);
revealQuestion(room, 17000);
assert.equal(room.lastReveal.groomChoice, null);
setGroomChoiceByHost(room, 0, 17500);
assert.equal(room.lastReveal.groomChoice, 0);
assert.equal(room.players[p1.id].hotSeatMatches, 2);

// 5. Round 4 Felicitations
startRound(room, 3, 18000);
assert.equal(room.phase, 'FELICITATIONS');
const felRes = addFelicitation(room, { playerId: p2.id, tag: 'Prayers & Barakah', message: 'Mabrook AbdulAzeez & Nafisa!' }, 18500);
assert.ok(felRes.item);
reactFelicitation(room, felRes.item.id, 'pray', 19000);
assert.equal(room.felicitations[0].reactions.pray, 1);

nextStep(room, 20000);
assert.equal(room.phase, 'FINAL_PODIUM');
const board = getLeaderboard(room);
assert.equal(board[0].id, p1.id);

console.log('All gameEngine unit tests passed!');
