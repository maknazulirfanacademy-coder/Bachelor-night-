import assert from 'node:assert/strict';
import WebSocket from 'ws';

const BASE = 'http://127.0.0.1:3000';
const WS_BASE = 'ws://127.0.0.1:3000/ws';

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const states = [];
    const cheers = [];
    ws.on('open', () => resolve({ ws, states, cheers }));
    ws.on('error', reject);
    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'STATE') states.push(msg.state);
      if (msg.type === 'CHEER') cheers.push(msg.cheer);
    });
  });
}

async function waitFor(predicate, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = predicate();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error('Timed out waiting for condition');
}

// 1. Verify HTML & /api/health
const htmlRes = await fetch(BASE);
assert.equal(htmlRes.status, 200);
const html = await htmlRes.text();
assert.ok(html.includes('Nafisa &amp; AbdulAzeez'));

const health = await (await fetch(`${BASE}/api/health`)).json();
assert.equal(health.ok, true);

// 2. Host creates room
const wantedCode = `NA${Date.now().toString(36).toUpperCase().slice(-4)}`;
const createRes = await fetch(`${BASE}/api/rooms`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ preferredCode: wantedCode })
});
assert.equal(createRes.status, 200);
const { code, hostSecret } = await createRes.json();
assert.equal(code, wantedCode);

// 3. Connect Host WebSocket
const hostSock = await connectWs(`${WS_BASE}?code=${code}&hostSecret=${hostSecret}`);
await waitFor(() => hostSock.states.length >= 1);

// 4. Two friends join via HTTP & connect via WebSocket (like personal phones scanning QR)
const j1 = await (
  await fetch(`${BASE}/api/rooms/${code}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Tunde', roleId: 'bestman', emoji: '🤵' })
  })
).json();
const j2 = await (
  await fetch(`${BASE}/api/rooms/${code}/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'AbdulAzeez', roleId: 'groom', emoji: '👑', isGroom: true })
  })
).json();

const p1Sock = await connectWs(`${WS_BASE}?code=${code}&playerId=${j1.player.id}`);
const p2Sock = await connectWs(`${WS_BASE}?code=${code}&playerId=${j2.player.id}`);
await waitFor(() => hostSock.states.at(-1)?.players.length === 2);

// 5. Cheer event from phone -> Host receives live cheer
p1Sock.ws.send(JSON.stringify({ type: 'ACTION', action: 'SEND_CHEER', payload: { emoji: '💍' } }));
await waitFor(() => hostSock.cheers.some((c) => c.emoji === '💍'));

// 6. Round 1 Trivia -> both phones answer -> auto-reveal triggers!
hostSock.ws.send(JSON.stringify({ type: 'ACTION', action: 'START_ROUND', payload: { roundIndex: 0 } }));
await waitFor(() => p1Sock.states.at(-1)?.phase === 'ROUND_INTRO');

hostSock.ws.send(JSON.stringify({ type: 'ACTION', action: 'NEXT_STEP' }));
await waitFor(() => p1Sock.states.at(-1)?.phase === 'QUESTION_ACTIVE');

// Ensure correctIndex is NOT leaked to phone 1
assert.equal(p1Sock.states.at(-1).currentQuestion.correctIndex, undefined);
const correctIdx = hostSock.states.at(-1).currentQuestion.correctIndex;

p1Sock.ws.send(JSON.stringify({ type: 'ACTION', action: 'SUBMIT_ANSWER', payload: { choice: correctIdx } }));
p2Sock.ws.send(JSON.stringify({ type: 'ACTION', action: 'SUBMIT_ANSWER', payload: { choice: (correctIdx + 1) % 4 } }));

// Wait for server auto-reveal (~900ms after all connected humans answer)
await waitFor(() => p1Sock.states.at(-1)?.phase === 'QUESTION_REVEAL', 4000);
assert.equal(p1Sock.states.at(-1).mySubmission.correct, true);
assert.ok(p1Sock.states.at(-1).mySubmission.pointsAwarded >= 700);

// 7. Round 3 Hot Seat -> AbdulAzeez sets real pick, Tunde matches
hostSock.ws.send(JSON.stringify({ type: 'ACTION', action: 'START_ROUND', payload: { roundIndex: 2 } }));
await waitFor(() => p2Sock.states.at(-1)?.roundIndex === 2 && p2Sock.states.at(-1)?.phase === 'ROUND_INTRO');
hostSock.ws.send(JSON.stringify({ type: 'ACTION', action: 'NEXT_STEP' }));
await waitFor(() => p2Sock.states.at(-1)?.phase === 'QUESTION_ACTIVE');

p2Sock.ws.send(JSON.stringify({ type: 'ACTION', action: 'SUBMIT_ANSWER', payload: { choice: 3 } }));
p1Sock.ws.send(JSON.stringify({ type: 'ACTION', action: 'SUBMIT_ANSWER', payload: { choice: 3 } }));
await waitFor(() => hostSock.states.at(-1)?.phase === 'QUESTION_REVEAL', 4000);
assert.equal(p1Sock.states.at(-1).lastReveal.groomChoice, 3);
assert.equal(p1Sock.states.at(-1).mySubmission.correct, true);

// 8. Round 4 Felicitations & Podium
hostSock.ws.send(JSON.stringify({ type: 'ACTION', action: 'START_ROUND', payload: { roundIndex: 3 } }));
await waitFor(() => p1Sock.states.at(-1)?.phase === 'FELICITATIONS');
p1Sock.ws.send(
  JSON.stringify({
    type: 'ACTION',
    action: 'ADD_FELICITATION',
    payload: { tag: 'Prayers & Barakah', message: 'Happy married life Nafisa & AbdulAzeez!' }
  })
);
await waitFor(() => hostSock.states.at(-1)?.felicitations.some((f) => f.message.includes('Happy married life')));

hostSock.ws.send(JSON.stringify({ type: 'ACTION', action: 'NEXT_STEP' }));
await waitFor(() => p1Sock.states.at(-1)?.phase === 'FINAL_PODIUM');

hostSock.ws.close();
p1Sock.ws.close();
p2Sock.ws.close();
console.log('All live WebSocket + HTTP multi-phone integration tests passed!');
