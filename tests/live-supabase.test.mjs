import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { createClient } from '@supabase/supabase-js';
import {
  createRoom,
  joinPlayer,
  startRound,
  startQuestion,
  submitAnswer,
  revealQuestion,
  sanitizeRoomForClient
} from '../shared/gameEngine.mjs';

const SUPABASE_URL = 'https://cyilqrmhvnxpaqovyros.supabase.co';
const SUPABASE_KEY = 'sb_publishable_QQL0E86CW8wpR5__6-ZPYw_E1pQduzG';

const sbHost = createClient(SUPABASE_URL, SUPABASE_KEY, { realtime: { transport: WebSocket } });
const sbPlayer = createClient(SUPABASE_URL, SUPABASE_KEY, { realtime: { transport: WebSocket } });

const code = `SB${Date.now().toString(36).toUpperCase().slice(-4)}`;
const room = createRoom(code);

// 1. Register room via RPC
const { data: ok, error: rpcErr } = await sbHost.rpc('na_upsert_room_state', {
  p_code: room.code,
  p_host_secret: room.hostSecret,
  p_public_state: sanitizeRoomForClient(room, { isHost: false })
});
assert.equal(rpcErr, null);
assert.equal(ok, true);

// 2. Host subscribes to channel
const hostCh = sbHost.channel(`na_room_${room.code}`, { config: { broadcast: { self: false } } });
const receivedEvents = [];
hostCh.on('broadcast', { event: 'player_event' }, ({ payload }) => receivedEvents.push(payload));
await new Promise((res) => hostCh.subscribe((st) => { if (st === 'SUBSCRIBED') res(); }));

// 3. Player checks room exists and subscribes + sends JOIN
const { data: row } = await sbPlayer.from('na_game_rooms').select('public_state').eq('code', room.code).single();
assert.equal(row.public_state.code, room.code);

const playerCh = sbPlayer.channel(`na_room_${room.code}`, { config: { broadcast: { self: false } } });
const playerStates = [];
playerCh.on('broadcast', { event: 'state' }, ({ payload }) => playerStates.push(payload.state));
await new Promise((res) => playerCh.subscribe((st) => { if (st === 'SUBSCRIBED') res(); }));

const joinPayload = {
  clientEventId: 'ev_join_1',
  eventType: 'JOIN',
  payload: { name: 'Quadri', roleId: 'bestman', emoji: '🤵' }
};
await playerCh.send({ type: 'broadcast', event: 'player_event', payload: joinPayload });
await sbPlayer.from('na_game_events').insert({
  client_event_id: 'ev_join_1',
  room_code: room.code,
  event_type: 'JOIN',
  payload: joinPayload.payload
});

// Wait for host broadcast receipt
const startWait = Date.now();
while (receivedEvents.length === 0 && Date.now() - startWait < 5000) {
  await new Promise((r) => setTimeout(r, 50));
}
assert.ok(receivedEvents.length >= 1);

const { player } = joinPlayer(room, receivedEvents[0].payload);
startRound(room, 0);
startQuestion(room, 0);
submitAnswer(room, player.id, room.questions.trivia[0].correctIndex);
revealQuestion(room);
const finalPublic = sanitizeRoomForClient(room, { isHost: false });
assert.ok(finalPublic.lastReveal.playerResults[player.id].correct);

await sbHost.rpc('na_upsert_room_state', {
  p_code: room.code,
  p_host_secret: room.hostSecret,
  p_public_state: finalPublic
});
await hostCh.send({ type: 'broadcast', event: 'state', payload: { state: finalPublic } });

const startWait2 = Date.now();
while (playerStates.length === 0 && Date.now() - startWait2 < 5000) {
  await new Promise((r) => setTimeout(r, 50));
}
assert.equal(playerStates.at(-1).phase, 'QUESTION_REVEAL');
assert.ok(playerStates.at(-1).lastReveal.playerResults[player.id].pointsAwarded >= 700);

await sbHost.removeChannel(hostCh);
await sbPlayer.removeChannel(playerCh);
console.log('Supabase Realtime + Postgres sync test passed for room', code);
