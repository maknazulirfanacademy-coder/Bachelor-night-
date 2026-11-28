import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Crown,
  LogOut,
  CheckCircle2,
  Clock,
  Flame,
  Send,
  Download,
  Trophy,
  Sparkles,
  Heart
} from 'lucide-react';
import { CHEER_EMOJIS, EVENT_META, FELICITATION_TAGS } from '../../shared/gameData.mjs';
import { downloadKeepsakeTribute } from '../lib/keepsake';
import { soundEngine } from '../lib/sound';
import { CheerEvent, RoomState } from '../types';
import { CelebrationOverlay } from './CelebrationOverlay';

interface PlayerViewProps {
  state: RoomState;
  playerId: string;
  cheers: CheerEvent[];
  connectionStatus: string;
  onAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
  onLeave: () => void;
}

const OPTION_STYLES = [
  { bg: 'from-rose-600 to-rose-700 border-rose-400/60', symbol: '◆' },
  { bg: 'from-sky-600 to-sky-700 border-sky-400/60', symbol: '●' },
  { bg: 'from-amber-500 to-amber-600 border-amber-300/60', symbol: '▲' },
  { bg: 'from-emerald-600 to-emerald-700 border-emerald-400/60', symbol: '■' }
];

export const PlayerView: React.FC<PlayerViewProps> = ({
  state,
  playerId,
  cheers,
  connectionStatus,
  onAction,
  onLeave
}) => {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [wishText, setWishText] = useState('');
  const [wishTag, setWishTag] = useState(FELICITATION_TAGS[0]);
  const [wishStatus, setWishStatus] = useState<string | null>(null);
  const clockOffsetRef = useRef(0);
  const lastPhaseRef = useRef(state.phase);

  const me = useMemo(
    () => state.leaderboard.find((p) => p.id === playerId) || state.players.find((p) => p.id === playerId) || null,
    [state.leaderboard, state.players, playerId]
  );

  useEffect(() => {
    clockOffsetRef.current = (state.serverNow || Date.now()) - Date.now();
  }, [state.serverNow]);

  useEffect(() => {
    if (lastPhaseRef.current !== state.phase) {
      if (state.phase === 'FINAL_PODIUM') {
        void confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
      }
      lastPhaseRef.current = state.phase;
    }
  }, [state.phase]);

  useEffect(() => {
    if (state.phase !== 'QUESTION_ACTIVE' || !state.questionEndsAt) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const serverEstimatedNow = Date.now() + clockOffsetRef.current;
      const rem = Math.max(0, Math.ceil(((state.questionEndsAt || 0) - serverEstimatedNow) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = window.setInterval(update, 200);
    return () => window.clearInterval(id);
  }, [state.phase, state.questionEndsAt]);

  const totalDurationSec = useMemo(() => {
    if (!state.questionEndsAt || !state.questionStartedAt) return 20;
    return Math.max(1, Math.round((state.questionEndsAt - state.questionStartedAt) / 1000));
  }, [state.questionEndsAt, state.questionStartedAt]);

  const progressPct = Math.max(0, Math.min(100, (secondsLeft / totalDurationSec) * 100));

  const handleVoteChoice = async (choice: number | string) => {
    if (submitting || state.mySubmission) return;
    setSubmitting(true);
    try {
      try {
        navigator.vibrate?.(25);
      } catch {
        // ignore
      }
      soundEngine.playLockIn();
      await onAction('SUBMIT_ANSWER', { choice });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendWish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishText.trim()) return;
    setSubmitting(true);
    setWishStatus(null);
    try {
      await onAction('ADD_FELICITATION', { tag: wishTag, message: wishText.trim() });
      setWishText('');
      setWishStatus('Sent to the celebration wall! 💍');
      window.setTimeout(() => setWishStatus(null), 3000);
    } catch (err: any) {
      setWishStatus(err?.message || 'Could not post wish.');
    } finally {
      setSubmitting(false);
    }
  };

  const myRank = me?.rank || state.leaderboard.findIndex((p) => p.id === playerId) + 1 || 1;

  return (
    <div className="min-h-screen bg-royal-stage text-ivory flex flex-col">
      <CelebrationOverlay cheers={cheers} />

      {/* Mobile Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-gold/25 bg-obsidian/90 backdrop-blur-md px-4 py-3">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl">{me?.emoji || '🎉'}</span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm truncate">{me?.name || 'Player'}</span>
                {me?.isGroom && (
                  <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-black text-obsidian shrink-0">
                    GROOM
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span>Room {state.code}</span>
                <span>·</span>
                <span className={connectionStatus === 'connected' ? 'text-emerald-400' : 'text-amber-300'}>
                  {connectionStatus === 'connected' ? '● Live' : '○ Syncing...'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-xl border border-gold/35 bg-midnight px-3 py-1 text-right">
              <p className="text-[10px] text-slate-400 leading-none">RANK #{myRank}</p>
              <p className="font-mono text-sm font-black text-gold-light">{(me?.score || 0).toLocaleString()}</p>
            </div>
            <button
              onClick={onLeave}
              className="rounded-xl bg-white/10 p-2 text-slate-300 hover:bg-rose-500/20 hover:text-rose-300"
              aria-label="Leave room"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-5 flex flex-col gap-5">
        {/* ================= LOBBY ================= */}
        {state.phase === 'LOBBY' && (
          <div className="space-y-5 animate-pop-in">
            <div className="glass-panel rounded-3xl p-6 text-center space-y-3 border-gold/35">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 border border-gold/35 px-3 py-1 text-[11px] font-bold text-gold-light">
                <Sparkles className="h-3.5 w-3.5" /> {EVENT_META.coupleTitle}
              </div>
              <h2 className="font-display text-3xl font-bold gold-shimmer-text">You&apos;re In, {me?.name}!</h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Welcome to AbdulAzeez&apos;s Bachelor&apos;s Night, {EVENT_META.creatorTribute.toLowerCase()}. Hang tight—the Host will launch Round 1 shortly!
              </p>
              {me?.isGroom && (
                <div className="rounded-2xl bg-gold/20 border border-gold p-3 text-xs font-bold text-gold-light">
                  👑 You are marked as THE GROOM (AbdulAzeez)! In Round 3, your phone sets the official answer for your friends to guess.
                </div>
              )}
            </div>

            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Brothers in the Room ({state.players.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {state.players.map((p) => (
                  <span
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border ${
                      p.id === playerId
                        ? 'border-gold bg-gold/15 text-gold-light'
                        : 'border-white/10 bg-obsidian/70 text-slate-200'
                    }`}
                  >
                    <span>{p.emoji}</span>
                    <span>{p.name}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Cheer Pad */}
            <div className="glass-panel rounded-3xl p-5 text-center space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-gold-light">
                Send Hype to the Big Screen!
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {CHEER_EMOJIS.map((em) => (
                  <button
                    key={em}
                    onClick={() => void onAction('SEND_CHEER', { emoji: em })}
                    className="h-12 w-12 rounded-2xl border border-white/15 bg-obsidian/80 text-2xl active:scale-90 hover:border-gold transition"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= ROUND INTRO ================= */}
        {state.phase === 'ROUND_INTRO' && (
          <div className="glass-panel rounded-3xl p-7 text-center space-y-4 my-auto animate-pop-in">
            <div className="text-5xl animate-float">{state.roundMeta.icon}</div>
            <p className="text-xs uppercase tracking-[0.22em] text-emerald-400 font-bold">Get Ready!</p>
            <h2 className="font-display text-3xl font-bold gold-shimmer-text">{state.roundMeta.title}</h2>
            <p className="text-sm text-slate-300">{state.roundMeta.subtitle}</p>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/5 px-4 py-2 text-xs font-semibold text-gold-light">
              <Clock className="h-4 w-4" /> Waiting for Host to start Question 1...
            </div>
          </div>
        )}

        {/* ================= QUESTION ACTIVE ================= */}
        {state.phase === 'QUESTION_ACTIVE' && state.currentQuestion && (
          <div className="space-y-4 animate-pop-in">
            {/* Timer Bar */}
            <div className="glass-panel rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-gold-light">
                  {state.roundMeta.icon} Q{state.questionIndex + 1}/{state.totalQuestionsInRound}
                </span>
                <span
                  className={`rounded-lg px-2.5 py-0.5 font-mono font-black ${
                    secondsLeft <= 5 ? 'bg-rose-500 text-white animate-pulse' : 'bg-gold text-obsidian'
                  }`}
                >
                  {secondsLeft}s
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-obsidian">
                <div
                  className={`h-full transition-all duration-200 ${
                    secondsLeft <= 5 ? 'bg-rose-500' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {state.roundIndex === 2 && me?.isGroom && (
              <div className="rounded-2xl border-2 border-gold bg-gold/20 p-3.5 text-center text-xs font-extrabold text-gold-light">
                👑 GROOM&apos;S HOT SEAT: Tap YOUR honest answer! Your friends are trying to guess what you pick.
              </div>
            )}

            <div className="glass-panel rounded-2xl p-4 sm:p-5">
              <p className="text-base sm:text-lg font-extrabold leading-snug text-ivory">
                {state.currentQuestion.prompt}
              </p>
            </div>

            {/* Already Submitted Confirmation */}
            {state.mySubmission ? (
              <div className="glass-panel rounded-3xl p-7 text-center space-y-3 border-emerald-400/50 bg-emerald-500/10">
                <CheckCircle2 className="h-12 w-12 text-emerald-400 mx-auto" />
                <h3 className="text-xl font-extrabold text-emerald-300">Answer Locked In!</h3>
                <p className="text-xs text-slate-300">
                  {state.answeredPlayerIds.length} of {state.players.length} brothers have answered...
                </p>
              </div>
            ) : (
              <>
                {/* Round 0 & Round 2 Options */}
                {(state.roundIndex === 0 || state.roundIndex === 2) && 'options' in state.currentQuestion && (
                  <div className="grid grid-cols-1 gap-3">
                    {state.currentQuestion.options.map((opt, idx) => {
                      const st = OPTION_STYLES[idx % OPTION_STYLES.length];
                      return (
                        <button
                          key={idx}
                          disabled={submitting}
                          onClick={() => void handleVoteChoice(idx)}
                          className={`flex items-center gap-3.5 rounded-2xl border bg-gradient-to-r ${st.bg} p-4 text-left shadow-lg active:scale-[0.98] transition`}
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/25 text-lg font-black text-white">
                            {st.symbol}
                          </span>
                          <span className="text-sm sm:text-base font-bold text-white leading-snug">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Round 1 Candidate List */}
                {state.roundIndex === 1 && (
                  <div className="grid grid-cols-1 gap-2.5">
                    {state.candidates.map((c) => (
                      <button
                        key={c.id}
                        disabled={submitting}
                        onClick={() => void handleVoteChoice(c.id)}
                        className="flex items-center justify-between rounded-2xl border border-gold/30 bg-midnight/90 px-4 py-3.5 text-left hover:border-gold active:scale-[0.98] transition"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{c.emoji}</span>
                          <span className="font-bold text-sm sm:text-base text-ivory">{c.name}</span>
                        </div>
                        <span className="rounded-xl bg-gold/20 px-3 py-1 text-xs font-bold text-gold-light">
                          Vote
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ================= QUESTION REVEAL ================= */}
        {state.phase === 'QUESTION_REVEAL' && state.lastReveal && (
          <div className="space-y-4 animate-pop-in">
            {state.mySubmission?.correct ? (
              <div className="rounded-3xl border-2 border-emerald-400 bg-emerald-500/20 p-6 text-center space-y-2 shadow-xl">
                <div className="text-4xl">🎉</div>
                <h3 className="text-2xl font-black text-emerald-300">
                  +{state.mySubmission.pointsAwarded || 0} PTS!
                </h3>
                <p className="text-xs font-bold text-ivory">
                  {me?.isGroom && state.roundIndex === 2
                    ? 'Groom answer locked & shared!'
                    : state.roundIndex === 1
                      ? 'You voted with the winning majority!'
                      : 'Spot on!'}
                </p>
                {(me?.streak || 0) >= 2 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-3 py-1 text-xs font-bold text-amber-300">
                    <Flame className="h-3.5 w-3.5" /> {me?.streak}x Answer Streak!
                  </span>
                )}
              </div>
            ) : state.mySubmission ? (
              <div className="rounded-3xl border border-white/15 bg-midnight p-6 text-center space-y-2">
                <div className="text-4xl">😅</div>
                <h3 className="text-xl font-extrabold text-slate-200">
                  {state.roundIndex === 2 && state.lastReveal.groomChoice === null
                    ? 'Waiting for Groom Reveal...'
                    : 'Not quite that one!'}
                </h3>
                <p className="text-xs text-slate-400">Next question is right around the corner—stay locked in!</p>
              </div>
            ) : (
              <div className="rounded-3xl border border-amber-400/35 bg-amber-500/10 p-6 text-center space-y-1">
                <div className="text-4xl">⏱️</div>
                <h3 className="text-xl font-extrabold text-amber-200">Time&apos;s Up!</h3>
                <p className="text-xs text-slate-300">Be faster on the next tap!</p>
              </div>
            )}

            {/* Show Winning Answer */}
            <div className="glass-panel rounded-2xl p-4 space-y-2">
              <p className="text-[11px] uppercase tracking-wider text-gold font-bold">Official Outcome</p>
              {state.roundIndex === 0 && state.currentQuestion && 'options' in state.currentQuestion && (
                <>
                  <p className="text-sm font-bold text-emerald-300">
                    ✅ {state.currentQuestion.options[state.lastReveal.correctIndex]}
                  </p>
                  {state.lastReveal.explanation && (
                    <p className="text-xs text-slate-300">{state.lastReveal.explanation}</p>
                  )}
                </>
              )}
              {state.roundIndex === 1 && (
                <p className="text-sm font-bold text-gold-light">
                  🎯 Top Vote:{' '}
                  {(state.lastReveal.candidates || [])
                    .filter((c: any) => state.lastReveal.winningIds?.includes(c.id))
                    .map((c: any) => `${c.emoji} ${c.name}`)
                    .join(', ') || 'No votes cast'}
                </p>
              )}
              {state.roundIndex === 2 && state.currentQuestion && 'options' in state.currentQuestion && (
                <p className="text-sm font-bold text-gold-light">
                  👑 AbdulAzeez picked:{' '}
                  {state.lastReveal.groomChoice !== null
                    ? state.currentQuestion.options[state.lastReveal.groomChoice]
                    : 'Host is selecting...'}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ================= LEADERBOARD ================= */}
        {state.phase === 'LEADERBOARD' && (
          <div className="glass-panel rounded-3xl p-5 space-y-4 animate-pop-in">
            <div className="text-center">
              <Trophy className="h-8 w-8 text-gold mx-auto mb-1" />
              <h2 className="font-display text-2xl font-bold gold-shimmer-text">Live Standings</h2>
              <p className="text-xs text-slate-300">
                You are currently <strong className="text-gold-light">#{myRank}</strong> with{' '}
                <strong>{(me?.score || 0).toLocaleString()} pts</strong>
              </p>
            </div>
            <div className="space-y-2">
              {state.leaderboard.slice(0, 8).map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 border ${
                    p.id === playerId ? 'border-gold bg-gold/15' : 'border-white/10 bg-obsidian/65'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-black w-6">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <span>{p.emoji}</span>
                    <span className="font-bold text-sm">{p.name}</span>
                  </div>
                  <span className="font-mono text-sm font-black text-gold-light">{p.score.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= FELICITATIONS ================= */}
        {state.phase === 'FELICITATIONS' && (
          <div className="space-y-4 animate-pop-in">
            <form onSubmit={handleSendWish} className="glass-panel rounded-3xl p-5 space-y-3 border-gold/40">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base text-gold-light flex items-center gap-2">
                  <Heart className="h-4 w-4 text-rose-400 fill-current" />
                  Felicitate Nafisa &amp; AbdulAzeez
                </h2>
                <span className="text-[11px] font-bold text-emerald-300">+500 pts!</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {FELICITATION_TAGS.map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setWishTag(t)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      wishTag === t ? 'bg-gold text-obsidian' : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                maxLength={400}
                value={wishText}
                onChange={(e) => setWishText(e.target.value)}
                placeholder="Write a prayer, marriage tip, or brotherhood toast for AbdulAzeez & Nafisa..."
                className="w-full rounded-2xl border border-white/15 bg-obsidian/80 px-3.5 py-2.5 text-sm text-ivory placeholder:text-slate-500 focus:border-gold focus:outline-none"
              />

              {wishStatus && <p className="text-xs font-semibold text-emerald-300">{wishStatus}</p>}

              <button
                type="submit"
                disabled={submitting || wishText.trim().length < 2}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-gold via-gold-light to-gold py-3 text-sm font-extrabold text-obsidian disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> Send to Big Screen
              </button>
            </form>

            <div className="space-y-2.5">
              {state.felicitations.map((f) => (
                <div
                  key={f.id}
                  className={`rounded-2xl border p-4 space-y-2 ${
                    f.pinned ? 'border-gold/60 bg-gold/10' : 'border-white/10 bg-midnight/80'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-gold-light">
                      {f.authorEmoji} {f.authorName}
                    </span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-emerald-300">
                      {f.tag}
                    </span>
                  </div>
                  <p className="text-sm text-ivory/95">{f.message}</p>
                  <div className="flex items-center gap-2 pt-1">
                    {[
                      { key: 'heart', icon: '❤️' },
                      { key: 'fire', icon: '🔥' },
                      { key: 'pray', icon: '🤲' },
                      { key: 'laugh', icon: '😂' }
                    ].map((r) => (
                      <button
                        key={r.key}
                        onClick={() =>
                          void onAction('REACT_FELICITATION', { felicitationId: f.id, reactionKey: r.key })
                        }
                        className="rounded-full bg-white/5 px-2.5 py-1 text-xs hover:bg-white/15 active:scale-95"
                      >
                        {r.icon} {(f.reactions as any)[r.key] || 0}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= FINAL PODIUM ================= */}
        {state.phase === 'FINAL_PODIUM' && (
          <div className="space-y-5 animate-pop-in">
            <div className="glass-panel rounded-3xl p-6 text-center space-y-2 border-gold">
              <div className="text-5xl">{myRank === 1 ? '🏆' : myRank === 2 ? '🥈' : myRank === 3 ? '🥉' : '🎉'}</div>
              <p className="text-xs uppercase tracking-widest text-gold font-bold">Final Result</p>
              <h2 className="font-display text-3xl font-bold gold-shimmer-text">
                You Placed #{myRank}!
              </h2>
              <p className="font-mono text-2xl font-black text-ivory">{(me?.score || 0).toLocaleString()} pts</p>
              <p className="text-xs text-slate-300 pt-1">
                {EVENT_META.creatorTribute}
              </p>
            </div>

            <div className="glass-panel rounded-3xl p-5 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-gold-light flex items-center gap-1.5">
                <Crown className="h-4 w-4 text-gold" /> Top Brothers
              </p>
              {state.leaderboard.slice(0, 5).map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2 border ${
                    p.id === playerId ? 'border-gold bg-gold/15' : 'border-white/10 bg-obsidian/65'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span>{idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}</span>
                    <span>{p.emoji}</span>
                    <span className="font-bold text-sm">{p.name}</span>
                  </div>
                  <span className="font-mono text-sm font-black text-gold-light">{p.score.toLocaleString()}</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => downloadKeepsakeTribute(state)}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-gold via-gold-light to-gold py-3.5 text-sm font-extrabold text-obsidian shadow-xl"
            >
              <Download className="h-4 w-4" /> Download Keepsake Tribute (.html)
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
