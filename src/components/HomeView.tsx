import React, { useState } from 'react';
import { Smartphone, Tv, Sparkles, ArrowRight, RotateCcw, Wifi, Globe } from 'lucide-react';
import { EVENT_META, GROOMSMAN_ROLES } from '../../shared/gameData.mjs';
import { TransportMode } from '../types';

interface SavedSession {
  role: 'host' | 'player';
  code: string;
  hostSecret?: string;
  playerId?: string;
  playerName?: string;
}

interface HomeViewProps {
  mode: TransportMode;
  initialJoinCode: string;
  savedSession: SavedSession | null;
  busy: boolean;
  error: string | null;
  onCreateHost: (preferredCode?: string) => Promise<void>;
  onJoinPlayer: (payload: { code: string; name: string; roleId: string; emoji: string; isGroom: boolean }) => Promise<void>;
  onResumeSaved: () => Promise<void>;
  onClearSaved: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  mode,
  initialJoinCode,
  savedSession,
  busy,
  error,
  onCreateHost,
  onJoinPlayer,
  onResumeSaved,
  onClearSaved
}) => {
  const [activeTab, setActiveTab] = useState<'join' | 'host'>(initialJoinCode ? 'join' : 'join');
  const [roomCode, setRoomCode] = useState(initialJoinCode || '');
  const [name, setName] = useState('');
  const [selectedRole, setSelectedRole] = useState(GROOMSMAN_ROLES[1].id);
  const [preferredCode, setPreferredCode] = useState('AZEEZ7');

  const roleObj = GROOMSMAN_ROLES.find((r) => r.id === selectedRole) || GROOMSMAN_ROLES[1];

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onJoinPlayer({
      code: roomCode.trim().toUpperCase(),
      name: name.trim(),
      roleId: roleObj.id,
      emoji: roleObj.emoji,
      isGroom: roleObj.id === 'groom'
    });
  };

  return (
    <div className="min-h-screen bg-royal-stage flex flex-col items-center justify-between px-4 py-6 sm:py-10">
      {/* Top Celebration Banner */}
      <div className="w-full max-w-4xl text-center space-y-3 animate-pop-in">
        <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs sm:text-sm font-semibold text-gold-light shadow-lg">
          <Sparkles className="h-3.5 w-3.5 text-gold" />
          <span>{EVENT_META.creatorTribute}</span>
        </div>

        {/* Couple photo (file lives in the /public folder; hides itself if missing) */}
        <div className="mx-auto mt-3 h-52 w-40 sm:h-64 sm:w-48 overflow-hidden rounded-3xl border-2 border-gold/60 shadow-2xl">
          <img
            src={`${import.meta.env.BASE_URL}1795811288854.jpg`}
            alt="The happy couple"
            className="h-full w-full object-cover object-top"
            onError={(e) => {
              e.currentTarget.parentElement!.style.display = 'none';
            }}
          />
        </div>

        <div className="pt-2">
          <p className="text-xs uppercase tracking-[0.28em] text-emerald-400 font-bold">
            💍 Marriage Celebration &amp; Brotherhood Showdown
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight gold-shimmer-text mt-1">
            {EVENT_META.coupleTitle}
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
            Bachelor&apos;s Night interactive multiplayer arena — connect from your personal phone and compete with the squad!
          </p>
        </div>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-md my-6 space-y-4">
        {savedSession && (
          <div className="glass-panel rounded-2xl p-3.5 flex items-center justify-between gap-3 border-emerald-400/35">
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-300">Active Session Found · Room {savedSession.code}</p>
              <p className="text-xs text-slate-300 truncate">
                {savedSession.role === 'host'
                  ? 'Resume Hosting Big Screen'
                  : `Rejoin as ${savedSession.playerName || 'Player'}`}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={onResumeSaved}
                disabled={busy}
                className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-obsidian hover:bg-emerald-400"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Resume
              </button>
              <button
                onClick={onClearSaved}
                className="rounded-xl px-2 py-1.5 text-xs text-slate-400 hover:bg-white/10"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        <div className="glass-panel rounded-3xl p-5 sm:p-6 shadow-2xl">
          {/* Role Selector Tabs */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-obsidian/70 p-1.5 mb-5">
            <button
              type="button"
              onClick={() => setActiveTab('join')}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-bold transition ${
                activeTab === 'join'
                  ? 'bg-gold text-obsidian shadow-md'
                  : 'text-slate-300 hover:text-ivory'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              Join on Phone
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('host')}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs sm:text-sm font-bold transition ${
                activeTab === 'host'
                  ? 'bg-gold text-obsidian shadow-md'
                  : 'text-slate-300 hover:text-ivory'
              }`}
            >
              <Tv className="h-4 w-4" />
              Host Party Screen
            </button>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}

          {activeTab === 'join' ? (
            <form onSubmit={handleJoinSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Room Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={8}
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  placeholder="e.g. AZEEZ7"
                  className="w-full rounded-2xl border border-white/15 bg-obsidian/80 px-4 py-3 text-center text-xl font-extrabold tracking-[0.25em] text-gold-light placeholder:text-slate-600 focus:border-gold focus:outline-none uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Your Name / Nickname
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name (e.g. Tunde, Quadri)"
                  className="w-full rounded-2xl border border-white/15 bg-obsidian/80 px-4 py-3 text-sm font-medium text-ivory placeholder:text-slate-500 focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Pick Your Groomsman Badge
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {GROOMSMAN_ROLES.map((r) => {
                    const active = selectedRole === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedRole(r.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                          r.id === 'groom' ? 'col-span-2' : ''
                        } ${
                          active
                            ? 'border-gold bg-gold/15 text-gold-light'
                            : 'border-white/10 bg-obsidian/50 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span className="text-base">{r.emoji}</span>
                        <span className="truncate">{r.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || !roomCode.trim() || !name.trim()}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-gold via-gold-light to-gold py-3.5 text-sm font-extrabold text-obsidian shadow-lg hover:brightness-105 active:scale-[0.99] transition disabled:opacity-50"
              >
                {busy ? 'Joining Room...' : 'Join Bachelor’s Night'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-gold/25 bg-obsidian/60 p-4 text-xs text-slate-300 space-y-2">
                <p className="font-bold text-gold-light text-sm">For Host / MC / Projector Screen</p>
                <p>
                  Launch the live game room to get a scannable <strong>QR Code &amp; Room Code</strong>. Friends scan with their phones to play all 4 rounds live!
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  Custom Room Code (Optional)
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={preferredCode}
                  onChange={(e) => setPreferredCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="AZEEZ7"
                  className="w-full rounded-2xl border border-white/15 bg-obsidian/80 px-4 py-3 text-center text-lg font-extrabold tracking-[0.22em] text-gold-light focus:border-gold focus:outline-none uppercase"
                />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => onCreateHost(preferredCode)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-400 py-3.5 text-sm font-extrabold text-obsidian shadow-lg hover:brightness-105 active:scale-[0.99] transition disabled:opacity-50"
              >
                {busy ? 'Launching Room...' : 'Launch Live Party Room'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="text-center space-y-1.5 text-xs text-slate-400">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 border border-white/10">
          {mode === 'server' ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span>Live WebSocket Multiplayer Server</span>
            </>
          ) : mode === 'supabase' ? (
            <>
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span>Supabase Realtime Cloud Sync (GitHub Pages Ready)</span>
            </>
          ) : (
            <>
              <Globe className="h-3.5 w-3.5 text-gold" />
              <span>Static GitHub Pages P2P Mode (WebRTC)</span>
            </>
          )}
        </div>
        <p>
          Felicitation App for <strong className="text-ivory">Nafisa &amp; AbdulAzeez</strong> · Created by{' '}
          <strong className="text-gold-light">{EVENT_META.creatorName}</strong>
        </p>
      </footer>
    </div>
  );
}
