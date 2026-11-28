import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Copy,
  Check,
  QrCode as QrIcon,
  Volume2,
  VolumeX,
  Play,
  SkipForward,
  Crown,
  Users,
  Sparkles,
  Trophy,
  Download,
  Edit3,
  RotateCcw,
  LogOut,
  Trash2,
  Bot,
  Eye,
  EyeOff,
  Send,
  Star
} from 'lucide-react';
import { EVENT_META, FELICITATION_TAGS, ROUND_DEFS } from '../../shared/gameData.mjs';
import { downloadKeepsakeTribute } from '../lib/keepsake';
import { soundEngine } from '../lib/sound';
import { getJoinUrl } from '../lib/transport';
import { CheerEvent, RoomState } from '../types';
import { CelebrationOverlay } from './CelebrationOverlay';
import { QrCode } from './QrCode';
import { QuestionEditorModal } from './QuestionEditorModal';

interface HostViewProps {
  state: RoomState;
  cheers: CheerEvent[];
  connectionStatus: string;
  onAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
  onLeave: () => void;
}

const OPTION_STYLES = [
  { bg: 'from-rose-600/90 to-rose-700/90 border-rose-400/50', symbol: '◆', label: 'A' },
  { bg: 'from-sky-600/90 to-sky-700/90 border-sky-400/50', symbol: '●', label: 'B' },
  { bg: 'from-amber-500/90 to-amber-600/90 border-amber-300/60', symbol: '▲', label: 'C' },
  { bg: 'from-emerald-600/90 to-emerald-700/90 border-emerald-400/50', symbol: '■', label: 'D' }
];

export const HostView: React.FC<HostViewProps> = ({ state, cheers, connectionStatus, onAction, onLeave }) => {
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [showSecretGroomPad, setShowSecretGroomPad] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [hostMessage, setHostMessage] = useState('');
  const [hostTag, setHostTag] = useState(FELICITATION_TAGS[0]);
  const clockOffsetRef = useRef(0);
  const lastPhaseRef = useRef(state.phase);
  const lastTickSecRef = useRef(-1);

  const joinUrl = useMemo(() => getJoinUrl(state.code), [state.code]);

  useEffect(() => {
    soundEngine.muted = state.soundMuted;
  }, [state.soundMuted]);

  useEffect(() => {
    clockOffsetRef.current = (state.serverNow || Date.now()) - Date.now();
  }, [state.serverNow]);

  // Phase transition sound + confetti
  useEffect(() => {
    if (lastPhaseRef.current !== state.phase) {
      if (state.phase === 'QUESTION_REVEAL') {
        soundEngine.playReveal(true);
      } else if (state.phase === 'FINAL_PODIUM') {
        soundEngine.playFanfare();
        void confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
        window.setTimeout(() => {
          void confetti({ particleCount: 70, angle: 60, spread: 60, origin: { x: 0.1, y: 0.7 } });
          void confetti({ particleCount: 70, angle: 120, spread: 60, origin: { x: 0.9, y: 0.7 } });
        }, 450);
      }
      lastPhaseRef.current = state.phase;
    }
  }, [state.phase]);

  // Timer ticker
  useEffect(() => {
    if (state.phase !== 'QUESTION_ACTIVE' || !state.questionEndsAt) {
      setSecondsLeft(0);
      lastTickSecRef.current = -1;
      return;
    }
    const update = () => {
      const serverEstimatedNow = Date.now() + clockOffsetRef.current;
      const rem = Math.max(0, Math.ceil(((state.questionEndsAt || 0) - serverEstimatedNow) / 1000));
      setSecondsLeft(rem);
      if (rem > 0 && rem <= 5 && rem !== lastTickSecRef.current) {
        lastTickSecRef.current = rem;
        soundEngine.playTick(true);
      }
    };
    update();
    const id = window.setInterval(update, 200);
    return () => window.clearInterval(id);
  }, [state.phase, state.questionEndsAt]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard fallback
    }
  };

  const totalDurationSec = useMemo(() => {
    if (!state.questionEndsAt || !state.questionStartedAt) return 20;
    return Math.max(1, Math.round((state.questionEndsAt - state.questionStartedAt) / 1000));
  }, [state.questionEndsAt, state.questionStartedAt]);

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / totalDurationSec) * 100));

  const submitHostFelicitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostMessage.trim()) return;
    await onAction('ADD_FELICITATION', {
      authorName: EVENT_META.creatorName,
      authorEmoji: '✨',
      tag: hostTag,
      message: hostMessage.trim()
    });
    setHostMessage('');
  };

  const spotlightWish = state.felicitations.find((f) => f.spotlighted) || state.felicitations[0];

  return (
    <div className="min-h-screen bg-royal-stage text-ivory flex flex-col">
      <CelebrationOverlay cheers={cheers} />

      {/* Top Host Control Bar */}
      <header className="sticky top-0 z-30 border-b border-gold/20 bg-obsidian/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-gold to-gold-dark font-display text-lg font-bold text-obsidian shadow">
              N&amp;A
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-gold-light">
                  {EVENT_META.coupleTitle} · Bachelor&apos;s Night
                </h1>
                <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 border border-emerald-500/30">
                  {connectionStatus === 'connected' ? 'LIVE' : connectionStatus.toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{EVENT_META.creatorTribute}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-gold/35 bg-midnight px-3 py-1.5">
              <span className="text-[11px] text-slate-400">ROOM</span>
              <span className="font-mono text-sm font-black tracking-widest text-gold-light">{state.code}</span>
            </div>

            <button
              onClick={copyLink}
              className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/15 transition"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-gold" />}
              <span>{copied ? 'Link Copied!' : 'Copy Link'}</span>
            </button>

            <button
              onClick={() => setShowQrModal(true)}
              className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/15 transition"
            >
              <QrIcon className="h-3.5 w-3.5 text-gold" />
              <span className="hidden sm:inline">QR Code</span>
            </button>

            {state.questions && (
              <button
                onClick={() => setShowEditor(true)}
                className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/15 transition"
              >
                <Edit3 className="h-3.5 w-3.5 text-gold" />
                <span className="hidden md:inline">Questions</span>
              </button>
            )}

            <button
              onClick={() => void onAction('TOGGLE_SOUND', { soundMuted: !state.soundMuted })}
              className="rounded-xl bg-white/10 p-2 hover:bg-white/15 transition"
              title={state.soundMuted ? 'Unmute Sound' : 'Mute Sound'}
            >
              {state.soundMuted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-emerald-300" />}
            </button>

            <button
              onClick={() => void onAction('RESET_GAME')}
              className="rounded-xl bg-white/10 p-2 hover:bg-white/15 transition text-slate-300"
              title="Reset game back to Lobby (keep joined friends)"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              onClick={onLeave}
              className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-2 hover:bg-rose-500/25 transition text-rose-300"
              title="Exit Host Screen"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Round Navigation Strip */}
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 pb-2.5">
          {ROUND_DEFS.map((r) => {
            const isCurrent = state.roundIndex === r.index && state.phase !== 'LOBBY' && state.phase !== 'FINAL_PODIUM';
            return (
              <button
                key={r.id}
                onClick={() => void onAction('START_ROUND', { roundIndex: r.index })}
                className={`shrink-0 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  isCurrent
                    ? 'bg-gold text-obsidian'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {r.icon} {r.shortTitle}
              </button>
            );
          })}
          <button
            onClick={() => void onAction('TOGGLE_AUTO_REVEAL')}
            className={`ml-auto shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
              state.autoReveal
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-white/15 bg-white/5 text-slate-400'
            }`}
          >
            Auto-Reveal: {state.autoReveal ? 'ON' : 'OFF'}
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {/* ================= LOBBY ================= */}
        {state.phase === 'LOBBY' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* QR & Join Info */}
            <div className="lg:col-span-5 glass-panel rounded-3xl p-6 text-center space-y-5 shadow-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 border border-gold/40 px-3 py-1 text-xs font-bold text-gold-light">
                <Sparkles className="h-3.5 w-3.5" /> Scan with Phone Camera to Play
              </div>

              <div className="flex justify-center">
                <QrCode value={joinUrl} size={200} />
              </div>

              <div className="rounded-2xl bg-obsidian/75 border border-gold/30 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Room Code</p>
                <p className="font-mono text-4xl sm:text-5xl font-black tracking-[0.22em] text-gold-light mt-1">
                  {state.code}
                </p>
                <p className="mt-2 break-all text-[11px] text-slate-400">{joinUrl}</p>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <button
                  onClick={copyLink}
                  className="flex items-center gap-2 rounded-xl bg-gold px-4 py-2.5 text-xs font-extrabold text-obsidian hover:bg-gold-light transition"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Join Link Copied!' : 'Copy Phone Join Link'}
                </button>
              </div>
            </div>

            {/* Squad Roster */}
            <div className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold flex items-center gap-2">
                    <Users className="h-6 w-6 text-gold" />
                    <span>Groomsmen &amp; Friends Lobby</span>
                    <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-sm font-black text-gold-light">
                      {state.players.length}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    Wait for AbdulAzeez &amp; friends to connect from their phones, then launch Round 1!
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {state.players.some((p) => p.isBot) ? (
                    <button
                      onClick={() => void onAction('CLEAR_BOTS')}
                      className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Clear Demo Bots
                    </button>
                  ) : (
                    <button
                      onClick={() => void onAction('ADD_BOTS')}
                      className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-white/10"
                      title="Add 3 simulated players to test or demo solo"
                    >
                      <Bot className="h-3.5 w-3.5 text-emerald-400" /> + Demo Bots
                    </button>
                  )}
                </div>
              </div>

              {state.players.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-obsidian/40 py-12 px-6 text-center space-y-2">
                  <p className="text-lg font-bold text-slate-200">Waiting for the Squad to Connect...</p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Ask friends to scan the QR code or visit the Join Link on their personal phones and enter code{' '}
                    <strong className="text-gold-light">{state.code}</strong>.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[360px] overflow-y-auto pr-1">
                  {state.players.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center justify-between gap-2 rounded-2xl border p-3 transition ${
                        p.isGroom
                          ? 'border-gold bg-gold/15'
                          : 'border-white/10 bg-obsidian/65'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-2xl">{p.emoji}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm truncate">{p.name}</span>
                            {p.isGroom && (
                              <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-black text-obsidian">
                                GROOM
                              </span>
                            )}
                          </div>
                          <span className={`text-[11px] ${p.connected ? 'text-emerald-400' : 'text-amber-300'}`}>
                            {p.connected ? '● Connected' : '○ Reconnecting...'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => void onAction('SET_GROOM', { playerId: p.isGroom ? null : p.id })}
                          className={`rounded-lg p-1.5 text-xs transition ${
                            p.isGroom
                              ? 'bg-gold text-obsidian'
                              : 'bg-white/5 text-slate-400 hover:text-gold-light hover:bg-white/10'
                          }`}
                          title={p.isGroom ? 'Unmark as Groom' : 'Set as AbdulAzeez (The Groom) for Hot Seat'}
                        >
                          <Crown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => void onAction('KICK_PLAYER', { playerId: p.id })}
                          className="rounded-lg bg-white/5 p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                          title="Remove player"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
                <p className="text-xs text-slate-400">
                  Tip: Tap <Crown className="inline h-3.5 w-3.5 text-gold" /> next to AbdulAzeez if he joins on his phone!
                </p>
                <button
                  onClick={() => void onAction('START_ROUND', { roundIndex: 0 })}
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-gold via-gold-light to-gold px-7 py-3.5 text-sm font-extrabold text-obsidian shadow-xl hover:brightness-105 transition"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start Round 1: Trivia Showdown
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= ROUND INTRO ================= */}
        {state.phase === 'ROUND_INTRO' && (
          <div className="mx-auto max-w-3xl glass-panel rounded-3xl p-8 sm:p-12 text-center space-y-6 animate-pop-in">
            <div className="text-6xl animate-float">{state.roundMeta.icon}</div>
            <p className="text-xs uppercase tracking-[0.28em] text-emerald-400 font-bold">
              Nafisa &amp; AbdulAzeez · Showdown Stage
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-bold gold-shimmer-text">{state.roundMeta.title}</h2>
            <p className="text-base sm:text-lg text-slate-200 max-w-xl mx-auto">{state.roundMeta.subtitle}</p>

            {state.roundIndex === 2 && (
              <div className="rounded-2xl border border-gold/35 bg-gold/10 p-4 text-sm text-gold-light max-w-lg mx-auto">
                {state.hasJoinedGroom
                  ? '👑 AbdulAzeez is connected on his phone and will secretly lock his real answer each question!'
                  : '👑 AbdulAzeez can share the room or you can enter his secret choice directly on the Host screen!'}
              </div>
            )}

            <button
              onClick={() => void onAction('NEXT_STEP')}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-400 px-8 py-4 text-base font-extrabold text-obsidian shadow-xl hover:brightness-105 transition"
            >
              <Play className="h-5 w-5 fill-current" />
              Launch Question 1
            </button>
          </div>
        )}

        {/* ================= QUESTION ACTIVE ================= */}
        {state.phase === 'QUESTION_ACTIVE' && state.currentQuestion && (
          <div className="space-y-6 animate-pop-in">
            {/* Timer & Status Header */}
            <div className="glass-panel rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-xl bg-gold/20 border border-gold/40 px-3 py-1 text-xs font-extrabold text-gold-light">
                    {state.roundMeta.icon} {state.roundMeta.shortTitle}
                  </span>
                  <span className="text-sm font-bold text-slate-300">
                    Question {state.questionIndex + 1} of {state.totalQuestionsInRound}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-white/10 px-3 py-1 text-xs font-bold text-ivory">
                    {state.answeredPlayerIds.length} / {state.players.length} Locked In
                  </span>
                  <div
                    className={`min-w-[58px] rounded-xl px-3 py-1 text-center font-mono text-lg font-black ${
                      secondsLeft <= 5 ? 'bg-rose-500 text-white animate-pulse' : 'bg-gold text-obsidian'
                    }`}
                  >
                    {secondsLeft}s
                  </div>
                </div>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-obsidian">
                <div
                  className={`h-full transition-all duration-200 ${
                    secondsLeft <= 5 ? 'bg-rose-500' : 'bg-gradient-to-r from-emerald-400 via-gold to-gold-light'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Prompt Box */}
            <div className="glass-panel rounded-3xl p-6 sm:p-10 text-center">
              <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight text-ivory">
                {state.currentQuestion.prompt}
              </h2>
            </div>

            {/* Round 0 or Round 2 Options */}
            {'options' in state.currentQuestion && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {state.currentQuestion.options.map((opt, idx) => {
                  const st = OPTION_STYLES[idx % OPTION_STYLES.length];
                  return (
                    <div
                      key={idx}
                      className={`flex items-center gap-4 rounded-2xl border bg-gradient-to-br ${st.bg} p-5 shadow-lg`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-black/25 text-xl font-black text-white">
                        {st.symbol}
                      </span>
                      <span className="text-base sm:text-xl font-bold text-white leading-snug">{opt}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Round 1 Candidates */}
            {state.roundIndex === 1 && (
              <div className="glass-panel rounded-3xl p-5">
                <p className="text-xs uppercase tracking-widest text-slate-400 font-bold mb-3 text-center">
                  Phones are voting among these brothers:
                </p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  {state.candidates.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-2 rounded-2xl border border-white/15 bg-obsidian/70 px-4 py-2.5 text-sm font-bold"
                    >
                      <span className="text-xl">{c.emoji}</span>
                      <span>{c.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Round 2 Secret Groom Entry Helper */}
            {state.roundIndex === 2 && (
              <div className="glass-panel rounded-2xl p-4 border-gold/40">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-gold-light">
                    <Crown className="h-5 w-5 text-gold" />
                    {state.hasGroomPicked ? (
                      <span className="text-emerald-300">AbdulAzeez&apos;s secret pick is LOCKED IN! ✅</span>
                    ) : state.hasJoinedGroom ? (
                      <span>Waiting for AbdulAzeez to pick on his phone (or enter secretly here)...</span>
                    ) : (
                      <span>Ask AbdulAzeez his answer &amp; lock it secretly before revealing!</span>
                    )}
                  </div>
                  <button
                    onClick={() => setShowSecretGroomPad((v) => !v)}
                    className="flex items-center gap-1.5 rounded-xl bg-gold/20 border border-gold/40 px-3 py-1.5 text-xs font-bold text-gold-light hover:bg-gold/30"
                  >
                    {showSecretGroomPad ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {showSecretGroomPad ? 'Hide Groom Pad' : 'Set Groom Pick on Host'}
                  </button>
                </div>

                {showSecretGroomPad && 'options' in state.currentQuestion && (
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {state.currentQuestion.options.map((opt, idx) => (
                      <button
                        key={idx}
                        onClick={async () => {
                          await onAction('SET_GROOM_CHOICE', { choiceIndex: idx });
                          setShowSecretGroomPad(false);
                        }}
                        className="rounded-xl border border-gold/40 bg-obsidian/80 px-3 py-2 text-xs font-bold text-ivory hover:bg-gold hover:text-obsidian transition text-left"
                      >
                        {OPTION_STYLES[idx]?.label}. {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={() => void onAction('REVEAL_NOW')}
                className="flex items-center gap-2 rounded-2xl bg-gold px-6 py-3 text-sm font-extrabold text-obsidian hover:bg-gold-light transition shadow-lg"
              >
                <SkipForward className="h-4 w-4" />
                Reveal Answer Now
              </button>
            </div>
          </div>
        )}

        {/* ================= QUESTION REVEAL ================= */}
        {state.phase === 'QUESTION_REVEAL' && state.currentQuestion && state.lastReveal && (
          <div className="space-y-6 animate-pop-in">
            <div className="glass-panel rounded-3xl p-6 text-center space-y-2">
              <span className="text-xs uppercase tracking-[0.2em] text-gold font-bold">
                {state.roundMeta.shortTitle} · Question {state.questionIndex + 1} Reveal
              </span>
              <h2 className="text-xl sm:text-3xl font-extrabold">{state.currentQuestion.prompt}</h2>
            </div>

            {/* Round 0 & Round 2 Distribution */}
            {(state.roundIndex === 0 || state.roundIndex === 2) && 'options' in state.currentQuestion && (
              <div className="space-y-4">
                {state.roundIndex === 2 && state.lastReveal.groomChoice === null && (
                  <div className="rounded-2xl border border-amber-400/50 bg-amber-500/15 p-4 text-center space-y-3">
                    <p className="text-sm font-bold text-amber-200">
                      👑 AbdulAzeez didn&apos;t tap before the buzzer! Select his real answer below to award points now:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl mx-auto">
                      {state.currentQuestion.options.map((opt, idx) => (
                        <button
                          key={idx}
                          onClick={() => void onAction('SET_GROOM_CHOICE', { choiceIndex: idx })}
                          className="rounded-xl border border-gold/50 bg-obsidian px-4 py-2.5 text-xs font-bold text-gold-light hover:bg-gold hover:text-obsidian transition"
                        >
                          {OPTION_STYLES[idx]?.label}. {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {state.currentQuestion.options.map((opt, idx) => {
                    const targetIdx =
                      state.roundIndex === 0 ? state.lastReveal.correctIndex : state.lastReveal.groomChoice;
                    const isWinner = targetIdx === idx;
                    const count = state.lastReveal.counts?.[idx] || 0;
                    const maxCount = Math.max(1, ...(state.lastReveal.counts || [1]));
                    const barPct = Math.round((count / maxCount) * 100);

                    return (
                      <div
                        key={idx}
                        className={`rounded-2xl border p-5 transition ${
                          isWinner
                            ? 'border-emerald-400 bg-emerald-500/20 shadow-lg shadow-emerald-500/15'
                            : 'border-white/10 bg-obsidian/65 opacity-80'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="font-bold text-base sm:text-lg">
                            {OPTION_STYLES[idx]?.symbol} {opt}
                          </span>
                          <span className="shrink-0 rounded-full bg-black/40 px-3 py-1 text-xs font-black">
                            {isWinner && (state.roundIndex === 2 ? '👑 GROOM PICK · ' : '✅ CORRECT · ')}
                            {count} {count === 1 ? 'vote' : 'votes'}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/40">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isWinner ? 'bg-emerald-400' : 'bg-slate-500'
                            }`}
                            style={{ width: `${count === 0 ? 0 : Math.max(8, barPct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {state.roundIndex === 0 && state.lastReveal.explanation && (
                  <div className="rounded-2xl border border-gold/30 bg-gold/10 px-5 py-3.5 text-center text-sm text-gold-light font-medium">
                    💡 {state.lastReveal.explanation}
                  </div>
                )}
              </div>
            )}

            {/* Round 1 Most Likely Results */}
            {state.roundIndex === 1 && (
              <div className="glass-panel rounded-3xl p-6 space-y-3">
                {(state.lastReveal.candidates || [])
                  .slice()
                  .sort((a: any, b: any) => b.votes - a.votes)
                  .map((c: any) => {
                    const isWin = state.lastReveal.winningIds?.includes(c.id);
                    const total = Math.max(1, state.lastReveal.totalSubmissions || 1);
                    const pct = Math.round((c.votes / total) * 100);
                    return (
                      <div
                        key={c.id}
                        className={`rounded-2xl border p-4 ${
                          isWin ? 'border-gold bg-gold/15' : 'border-white/10 bg-obsidian/60'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2 font-bold">
                            <span className="text-xl">{c.emoji}</span>
                            <span>{c.name}</span>
                            {isWin && (
                              <span className="rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-black text-obsidian">
                                MOST VOTED
                              </span>
                            )}
                          </div>
                          <span className="text-sm font-black text-gold-light">
                            {c.votes} {c.votes === 1 ? 'vote' : 'votes'} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-black/40 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isWin ? 'bg-gold' : 'bg-slate-500'}`}
                            style={{ width: `${c.votes === 0 ? 0 : Math.max(6, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={() => void onAction('NEXT_STEP')}
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-gold via-gold-light to-gold px-7 py-3.5 text-sm font-extrabold text-obsidian shadow-xl hover:brightness-105 transition"
              >
                {state.questionIndex + 1 < state.totalQuestionsInRound ? 'Next Question' : 'Show Round Leaderboard'}
                <SkipForward className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================= LEADERBOARD ================= */}
        {state.phase === 'LEADERBOARD' && (
          <div className="mx-auto max-w-3xl glass-panel rounded-3xl p-6 sm:p-8 space-y-6 animate-pop-in">
            <div className="text-center space-y-1">
              <Trophy className="h-10 w-10 text-gold mx-auto" />
              <h2 className="font-display text-3xl sm:text-4xl font-bold gold-shimmer-text">
                Standings After {state.roundMeta.shortTitle}
              </h2>
            </div>

            <div className="space-y-2.5">
              {state.leaderboard.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-2xl border px-4 py-3 ${
                    idx === 0
                      ? 'border-gold bg-gold/15'
                      : idx === 1
                        ? 'border-slate-300/40 bg-white/10'
                        : idx === 2
                          ? 'border-amber-700/50 bg-amber-900/20'
                          : 'border-white/10 bg-obsidian/65'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-7 text-center font-mono text-lg font-black text-gold-light">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <span className="text-2xl">{p.emoji}</span>
                    <div>
                      <p className="font-bold text-sm sm:text-base">
                        {p.name} {p.isGroom && <span className="text-xs text-gold-light">(Groom)</span>}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {p.correctCount} trivia · {p.hotSeatMatches} groom matches · {p.bestStreak}x best streak
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-lg font-black text-gold-light">{p.score.toLocaleString()}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-center pt-2">
              <button
                onClick={() => void onAction('NEXT_STEP')}
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-400 px-8 py-3.5 text-sm font-extrabold text-obsidian shadow-xl hover:brightness-105 transition"
              >
                {state.roundIndex < 3
                  ? `Continue to ${ROUND_DEFS[state.roundIndex + 1]?.shortTitle}`
                  : 'Reveal Final Podium'}
                <SkipForward className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================= FELICITATIONS WALL ================= */}
        {state.phase === 'FELICITATIONS' && (
          <div className="space-y-6 animate-pop-in">
            <div className="glass-panel rounded-3xl p-6 text-center space-y-2 border-gold/40">
              <p className="text-xs uppercase tracking-[0.25em] text-emerald-400 font-bold">
                Round 4 · Felicitations &amp; Barakah Wall
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold gold-shimmer-text">
                Wishes &amp; Marriage Wisdom for {EVENT_META.coupleTitle}
              </h2>
              <p className="text-sm text-slate-300">
                Friends are typing heartfelt prayers, advice &amp; congratulations on their phones right now (+500 bonus pts!).
              </p>
            </div>

            {spotlightWish && (
              <div className="rounded-3xl border-2 border-gold bg-gradient-to-br from-gold/15 via-midnight to-obsidian p-6 shadow-2xl">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1 text-xs font-black text-obsidian">
                    <Star className="h-3.5 w-3.5 fill-current" /> SPOTLIGHT FELICITATION
                  </span>
                  <span className="text-xs font-semibold text-emerald-300">{spotlightWish.tag}</span>
                </div>
                <p className="font-display text-2xl sm:text-3xl italic text-ivory leading-snug">
                  &ldquo;{spotlightWish.message}&rdquo;
                </p>
                <p className="mt-3 text-sm font-bold text-gold-light">
                  — {spotlightWish.authorEmoji} {spotlightWish.authorName}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Host Quick Wish Composer */}
              <form onSubmit={submitHostFelicitation} className="lg:col-span-4 glass-panel rounded-3xl p-5 space-y-3 h-fit">
                <h3 className="font-bold text-gold-light text-sm">Post Host / MC Note</h3>
                <select
                  value={hostTag}
                  onChange={(e) => setHostTag(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-obsidian px-3 py-2 text-xs text-ivory"
                >
                  {FELICITATION_TAGS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={3}
                  value={hostMessage}
                  onChange={(e) => setHostMessage(e.target.value)}
                  placeholder="Write a message for AbdulAzeez & Nafisa..."
                  className="w-full rounded-xl border border-white/15 bg-obsidian px-3 py-2 text-sm text-ivory focus:border-gold focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-gold py-2.5 text-xs font-extrabold text-obsidian hover:bg-gold-light"
                >
                  <Send className="h-3.5 w-3.5" /> Post to Wall
                </button>
              </form>

              {/* Wishes Grid */}
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {state.felicitations.map((f) => (
                  <div
                    key={f.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                      f.pinned ? 'border-gold/60 bg-gold/10' : 'border-white/10 bg-midnight/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-bold text-sm text-gold-light">
                          {f.authorEmoji} {f.authorName}
                        </span>
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          {f.tag}
                        </span>
                      </div>
                      <p className="text-sm text-ivory/95 leading-relaxed">{f.message}</p>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300 pt-2 border-t border-white/10">
                      <div className="flex items-center gap-2">
                        <span>❤️ {f.reactions.heart}</span>
                        <span>🔥 {f.reactions.fire}</span>
                        <span>🤲 {f.reactions.pray}</span>
                        <span>😂 {f.reactions.laugh}</span>
                      </div>
                      <button
                        onClick={() => void onAction('SPOTLIGHT_FELICITATION', { felicitationId: f.id })}
                        className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold hover:bg-gold hover:text-obsidian transition"
                      >
                        Spotlight
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
              <button
                onClick={() => downloadKeepsakeTribute(state)}
                className="flex items-center gap-2 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-3 text-xs font-bold text-gold-light hover:bg-gold/20"
              >
                <Download className="h-4 w-4" /> Download Keepsake Tribute
              </button>
              <button
                onClick={() => void onAction('NEXT_STEP')}
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-gold via-gold-light to-gold px-7 py-3.5 text-sm font-extrabold text-obsidian shadow-xl hover:brightness-105"
              >
                Reveal Grand Championship Podium <Trophy className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ================= FINAL PODIUM ================= */}
        {state.phase === 'FINAL_PODIUM' && (
          <div className="space-y-8 animate-pop-in">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/15 px-4 py-1 text-xs font-bold text-gold-light">
                {EVENT_META.creatorTribute}
              </div>
              <h2 className="font-display text-4xl sm:text-6xl font-bold gold-shimmer-text">
                Cheers to {EVENT_META.coupleTitle}!
              </h2>
              <p className="text-sm text-emerald-300 italic">{EVENT_META.blessingLine}</p>
            </div>

            {/* Olympic Top 3 Podium */}
            {state.leaderboard.length > 0 && (
              <div className="mx-auto grid max-w-4xl grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                {/* 2nd Place */}
                <div className="order-2 sm:order-1 glass-panel rounded-3xl p-5 text-center border-slate-300/35">
                  <div className="text-4xl mb-2">🥈</div>
                  {state.leaderboard[1] ? (
                    <>
                      <div className="text-3xl">{state.leaderboard[1].emoji}</div>
                      <h3 className="font-extrabold text-lg mt-1">{state.leaderboard[1].name}</h3>
                      <p className="font-mono text-gold-light font-black text-xl">
                        {state.leaderboard[1].score.toLocaleString()} pts
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">Runner Up</p>
                  )}
                </div>

                {/* 1st Place */}
                <div className="order-1 sm:order-2 rounded-3xl border-2 border-gold bg-gradient-to-b from-gold/25 via-midnight to-obsidian p-7 text-center shadow-2xl animate-pulse-gold">
                  <div className="text-5xl mb-2">🏆</div>
                  <div className="text-4xl">{state.leaderboard[0].emoji}</div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-gold font-bold mt-2">
                    Certified Chief Groomsman
                  </p>
                  <h3 className="font-extrabold text-2xl mt-1 text-ivory">{state.leaderboard[0].name}</h3>
                  <p className="font-mono text-gold-light font-black text-3xl mt-1">
                    {state.leaderboard[0].score.toLocaleString()} pts
                  </p>
                </div>

                {/* 3rd Place */}
                <div className="order-3 glass-panel rounded-3xl p-5 text-center border-amber-700/45">
                  <div className="text-4xl mb-2">🥉</div>
                  {state.leaderboard[2] ? (
                    <>
                      <div className="text-3xl">{state.leaderboard[2].emoji}</div>
                      <h3 className="font-extrabold text-lg mt-1">{state.leaderboard[2].name}</h3>
                      <p className="font-mono text-gold-light font-black text-xl">
                        {state.leaderboard[2].score.toLocaleString()} pts
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">3rd Place</p>
                  )}
                </div>
              </div>
            )}

            {/* Superlative Awards */}
            {state.superlatives.length > 0 && (
              <div className="mx-auto max-w-5xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {state.superlatives.map((aw, idx) => (
                  <div key={idx} className="glass-panel rounded-2xl p-4 text-center space-y-1">
                    <div className="text-3xl">{aw.emoji}</div>
                    <p className="text-xs font-bold text-gold-light uppercase tracking-wider">{aw.title}</p>
                    <p className="font-extrabold text-base">
                      {aw.winner.emoji} {aw.winner.name}
                    </p>
                    <p className="text-[11px] text-slate-300">{aw.stat}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3">
              <button
                onClick={() => downloadKeepsakeTribute(state)}
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-gold via-gold-light to-gold px-6 py-3.5 text-sm font-extrabold text-obsidian shadow-xl hover:brightness-105"
              >
                <Download className="h-4 w-4" /> Download Keepsake Tribute (.html)
              </button>
              <button
                onClick={() => void onAction('START_ROUND', { roundIndex: 3 })}
                className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-6 py-3.5 text-sm font-bold hover:bg-white/15"
              >
                Back to Felicitations Wall
              </button>
              <button
                onClick={() => void onAction('RESET_GAME')}
                className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-6 py-3.5 text-sm font-bold text-emerald-300 hover:bg-emerald-500/25"
              >
                <RotateCcw className="h-4 w-4" /> Play Again (Keep Players)
              </button>
            </div>
          </div>
        )}
      </main>

      {/* QR Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="glass-panel max-w-sm w-full rounded-3xl p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-extrabold text-gold-light">Scan to Join on Phone</h3>
            <div className="flex justify-center">
              <QrCode value={joinUrl} size={220} />
            </div>
            <p className="font-mono text-2xl font-black tracking-[0.2em] text-ivory">{state.code}</p>
            <button
              onClick={() => setShowQrModal(false)}
              className="w-full rounded-xl bg-gold py-2.5 text-xs font-extrabold text-obsidian"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Question Editor */}
      {state.questions && (
        <QuestionEditorModal
          isOpen={showEditor}
          initialQuestions={state.questions}
          onClose={() => setShowEditor(false)}
          onSave={async (questions) => {
            await onAction('UPDATE_QUESTIONS', questions);
          }}
        />
      )}
    </div>
  );
};
