import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HomeView } from './components/HomeView';
import { HostView } from './components/HostView';
import { PlayerView } from './components/PlayerView';
import {
  connectServerSession,
  createP2PHostSession,
  createServerHostRoom,
  createSupabaseHostSession,
  detectTransportMode,
  getSavedSupabaseHostRoom,
  joinP2PRoom,
  joinServerRoom,
  joinSupabaseRoom,
  SessionConnection
} from './lib/transport';
import { soundEngine } from './lib/sound';
import { CheerEvent, RoomState, TransportMode } from './types';

const STORAGE_KEY = 'na_bachelor_session_v1';

interface SavedSession {
  role: 'host' | 'player';
  code: string;
  mode?: TransportMode;
  hostSecret?: string;
  playerId?: string;
  playerName?: string;
  roleId?: string;
  emoji?: string;
  isGroom?: boolean;
}

export function App() {
  const [mode, setMode] = useState<TransportMode>('server');
  const [detecting, setDetecting] = useState(true);
  const [initialJoinCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('join') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  });

  const [savedSession, setSavedSession] = useState<SavedSession | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [role, setRole] = useState<'home' | 'host' | 'player'>('home');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<string>('connecting');
  const [cheers, setCheers] = useState<CheerEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connRef = useRef<SessionConnection | null>(null);
  const prevPlayerCountRef = useRef(0);

  useEffect(() => {
    let active = true;
    detectTransportMode().then((detected) => {
      if (active) {
        setMode(detected);
        setDetecting(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      connRef.current?.disconnect();
    };
  }, []);

  const pushCheer = useCallback((cheer: CheerEvent) => {
    setCheers((prev) => [...prev.slice(-14), cheer]);
    window.setTimeout(() => {
      setCheers((prev) => prev.filter((c) => c.id !== cheer.id));
    }, 3000);
  }, []);

  const handleStateUpdate = useCallback((next: RoomState) => {
    setRoomState((prev) => {
      if (prev && next.players.length > prevPlayerCountRef.current && next.phase === 'LOBBY') {
        soundEngine.playJoin();
      }
      prevPlayerCountRef.current = next.players.length;
      return next;
    });
  }, []);

  const persistSession = (sess: SavedSession | null) => {
    setSavedSession(sess);
    try {
      if (sess) localStorage.setItem(STORAGE_KEY, JSON.stringify(sess));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage quota errors
    }
  };

  const handleCreateHost = async (preferredCode?: string) => {
    setBusy(true);
    setError(null);
    try {
      connRef.current?.disconnect();
      if (mode === 'server') {
        const created = await createServerHostRoom(preferredCode);
        const conn = connectServerSession(
          { code: created.code, isHost: true, hostSecret: created.hostSecret },
          {
            onState: handleStateUpdate,
            onCheer: pushCheer,
            onStatusChange: (st) => setConnectionStatus(st),
            onError: (msg) => setError(msg)
          }
        );
        connRef.current = conn;
        setRoomState(created.state);
        setRole('host');
        setPlayerId(null);
        persistSession({ role: 'host', mode: 'server', code: created.code, hostSecret: created.hostSecret });
      } else if (mode === 'supabase') {
        const res = await createSupabaseHostSession(preferredCode, {
          onState: handleStateUpdate,
          onCheer: pushCheer,
          onStatusChange: (st) => setConnectionStatus(st),
          onError: (msg) => setError(msg)
        });
        connRef.current = res.connection;
        setRoomState(res.state);
        setRole('host');
        setPlayerId(null);
        persistSession({ role: 'host', mode: 'supabase', code: res.code, hostSecret: res.hostSecret });
      } else {
        const res = await createP2PHostSession(preferredCode, {
          onState: handleStateUpdate,
          onCheer: pushCheer,
          onStatusChange: (st) => setConnectionStatus(st),
          onError: (msg) => setError(msg)
        });
        connRef.current = res.connection;
        setRoomState(res.state);
        setRole('host');
        setPlayerId(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to launch room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinPlayer = async (payload: {
    code: string;
    name: string;
    roleId: string;
    emoji: string;
    isGroom: boolean;
    existingPlayerId?: string;
  }) => {
    setBusy(true);
    setError(null);
    try {
      connRef.current?.disconnect();
      if (mode === 'server') {
        const joined = await joinServerRoom(payload.code, {
          name: payload.name,
          roleId: payload.roleId,
          emoji: payload.emoji,
          playerId: payload.existingPlayerId,
          isGroom: payload.isGroom
        });
        const conn = connectServerSession(
          { code: joined.state.code, isHost: false, playerId: joined.player.id },
          {
            onState: handleStateUpdate,
            onCheer: pushCheer,
            onStatusChange: (st) => setConnectionStatus(st),
            onError: (msg) => setError(msg)
          }
        );
        connRef.current = conn;
        setPlayerId(joined.player.id);
        setRoomState(joined.state);
        setRole('player');
        persistSession({
          role: 'player',
          mode: 'server',
          code: joined.state.code,
          playerId: joined.player.id,
          playerName: joined.player.name,
          roleId: joined.player.roleId,
          emoji: joined.player.emoji,
          isGroom: joined.player.isGroom
        });
      } else if (mode === 'supabase') {
        const res = await joinSupabaseRoom(
          payload.code,
          {
            name: payload.name,
            roleId: payload.roleId,
            emoji: payload.emoji,
            playerId: payload.existingPlayerId,
            isGroom: payload.isGroom
          },
          {
            onState: handleStateUpdate,
            onCheer: pushCheer,
            onStatusChange: (st) => setConnectionStatus(st),
            onError: (msg) => setError(msg)
          }
        );
        connRef.current = res.connection;
        setPlayerId(res.player.id);
        setRoomState(res.state);
        setRole('player');
        persistSession({
          role: 'player',
          mode: 'supabase',
          code: res.state.code,
          playerId: res.player.id,
          playerName: res.player.name,
          roleId: res.player.roleId,
          emoji: res.player.emoji,
          isGroom: res.player.isGroom
        });
      } else {
        const res = await joinP2PRoom(
          payload.code,
          {
            name: payload.name,
            roleId: payload.roleId,
            emoji: payload.emoji,
            playerId: payload.existingPlayerId,
            isGroom: payload.isGroom
          },
          {
            onState: handleStateUpdate,
            onCheer: pushCheer,
            onStatusChange: (st) => setConnectionStatus(st),
            onError: (msg) => setError(msg)
          }
        );
        connRef.current = res.connection;
        setPlayerId(res.player.id);
        setRoomState(res.state);
        setRole('player');
      }
    } catch (err: any) {
      setError(err?.message || 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleResumeSaved = async () => {
    if (!savedSession) return;
    if (savedSession.role === 'host' && savedSession.hostSecret && mode === 'server') {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(savedSession.code)}/state?hostSecret=${encodeURIComponent(savedSession.hostSecret)}`
        );
        if (!res.ok) throw new Error('Previous room no longer active.');
        const data = await res.json();
        const conn = connectServerSession(
          { code: savedSession.code, isHost: true, hostSecret: savedSession.hostSecret },
          {
            onState: handleStateUpdate,
            onCheer: pushCheer,
            onStatusChange: (st) => setConnectionStatus(st),
            onError: (msg) => setError(msg)
          }
        );
        connRef.current = conn;
        setRoomState(data.state);
        setRole('host');
      } catch (err: any) {
        persistSession(null);
        setError(err?.message || 'Previous session expired.');
      } finally {
        setBusy(false);
      }
    } else if (savedSession.role === 'host' && mode === 'supabase') {
      const backup = getSavedSupabaseHostRoom();
      if (!backup || backup.code !== savedSession.code) {
        persistSession(null);
        setError('Saved Supabase host session not found.');
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const res = await createSupabaseHostSession(
          backup.code,
          {
            onState: handleStateUpdate,
            onCheer: pushCheer,
            onStatusChange: (st) => setConnectionStatus(st),
            onError: (msg) => setError(msg)
          },
          backup
        );
        connRef.current = res.connection;
        setRoomState(res.state);
        setRole('host');
      } catch (err: any) {
        persistSession(null);
        setError(err?.message || 'Could not resume Supabase room.');
      } finally {
        setBusy(false);
      }
    } else if (savedSession.role === 'player' && savedSession.playerName) {
      await handleJoinPlayer({
        code: savedSession.code,
        name: savedSession.playerName,
        roleId: savedSession.roleId || 'dayone',
        emoji: savedSession.emoji || '🤝',
        isGroom: Boolean(savedSession.isGroom),
        existingPlayerId: savedSession.playerId
      });
    }
  };

  const handleAction = async (action: string, payload: Record<string, unknown> = {}) => {
    if (!connRef.current) return;
    await connRef.current.sendAction(action, payload);
  };

  const handleLeave = () => {
    connRef.current?.disconnect();
    connRef.current = null;
    setRoomState(null);
    setRole('home');
    setPlayerId(null);
  };

  if (detecting) {
    return (
      <div className="min-h-screen bg-royal-stage flex flex-col items-center justify-center gap-3 text-ivory">
        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center font-display text-xl font-bold text-obsidian animate-pulse">
          N&amp;A
        </div>
        <p className="text-xs font-semibold tracking-widest uppercase text-gold-light">
          Preparing Bachelor&apos;s Night Arena...
        </p>
      </div>
    );
  }

  if (role === 'host' && roomState) {
    return (
      <HostView
        state={roomState}
        cheers={cheers}
        connectionStatus={connectionStatus}
        onAction={handleAction}
        onLeave={handleLeave}
      />
    );
  }

  if (role === 'player' && roomState && playerId) {
    return (
      <PlayerView
        state={roomState}
        playerId={playerId}
        cheers={cheers}
        connectionStatus={connectionStatus}
        onAction={handleAction}
        onLeave={handleLeave}
      />
    );
  }

  return (
    <HomeView
      mode={mode}
      initialJoinCode={initialJoinCode}
      savedSession={mode !== 'p2p' && (!savedSession?.mode || savedSession.mode === mode) ? savedSession : null}
      busy={busy}
      error={error}
      onCreateHost={handleCreateHost}
      onJoinPlayer={(p) => handleJoinPlayer(p)}
      onResumeSaved={handleResumeSaved}
      onClearSaved={() => persistSession(null)}
    />
  );
}

export default App;
