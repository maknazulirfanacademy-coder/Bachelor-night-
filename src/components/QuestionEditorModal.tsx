import React, { useState } from 'react';
import { X, Plus, Trash2, RotateCcw, Save } from 'lucide-react';
import {
  DEFAULT_HOTSEAT_QUESTIONS,
  DEFAULT_MOST_LIKELY_QUESTIONS,
  DEFAULT_TRIVIA_QUESTIONS
} from '../../shared/gameData.mjs';
import { HotSeatQuestion, MostLikelyQuestion, TriviaQuestion } from '../types';

interface Props {
  isOpen: boolean;
  initialQuestions: {
    trivia: TriviaQuestion[];
    mostLikely: MostLikelyQuestion[];
    hotSeat: HotSeatQuestion[];
  };
  onClose: () => void;
  onSave: (questions: {
    trivia: TriviaQuestion[];
    mostLikely: MostLikelyQuestion[];
    hotSeat: HotSeatQuestion[];
  }) => Promise<void>;
}

export const QuestionEditorModal: React.FC<Props> = ({ isOpen, initialQuestions, onClose, onSave }) => {
  const [tab, setTab] = useState<'trivia' | 'mostLikely' | 'hotSeat'>('trivia');
  const [trivia, setTrivia] = useState<TriviaQuestion[]>(() => JSON.parse(JSON.stringify(initialQuestions.trivia)));
  const [mostLikely, setMostLikely] = useState<MostLikelyQuestion[]>(() =>
    JSON.parse(JSON.stringify(initialQuestions.mostLikely))
  );
  const [hotSeat, setHotSeat] = useState<HotSeatQuestion[]>(() => JSON.parse(JSON.stringify(initialQuestions.hotSeat)));
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleReset = () => {
    setTrivia(JSON.parse(JSON.stringify(DEFAULT_TRIVIA_QUESTIONS)));
    setMostLikely(JSON.parse(JSON.stringify(DEFAULT_MOST_LIKELY_QUESTIONS)));
    setHotSeat(JSON.parse(JSON.stringify(DEFAULT_HOTSEAT_QUESTIONS)));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave({ trivia, mostLikely, hotSeat });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-gold/30 bg-midnight shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-gold-light">Customize Night Questions</h2>
            <p className="text-xs text-slate-300">Ready out-of-the-box — tweak or add inside jokes for AbdulAzeez &amp; Nafisa anytime.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-300 hover:bg-white/10" aria-label="Close editor">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-white/10 px-5 py-3">
          {[
            { id: 'trivia', label: `Round 1: Trivia (${trivia.length})` },
            { id: 'mostLikely', label: `Round 2: Most Likely (${mostLikely.length})` },
            { id: 'hotSeat', label: `Round 3: Hot Seat (${hotSeat.length})` }
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as 'trivia' | 'mostLikely' | 'hotSeat')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                tab === t.id ? 'bg-gold text-obsidian' : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'trivia' && (
            <>
              {trivia.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-white/10 bg-obsidian/60 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gold">Question {idx + 1}</span>
                    {trivia.length > 1 && (
                      <button
                        onClick={() => setTrivia((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTrivia((prev) => prev.map((item, i) => (i === idx ? { ...item, prompt: val } : item)));
                    }}
                    className="w-full rounded-lg border border-white/15 bg-midnight px-3 py-2 text-sm text-ivory focus:border-gold focus:outline-none"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${q.id}`}
                          checked={q.correctIndex === optIdx}
                          onChange={() =>
                            setTrivia((prev) => prev.map((item, i) => (i === idx ? { ...item, correctIndex: optIdx } : item)))
                          }
                          title="Mark as correct answer"
                          className="accent-emerald-400 h-4 w-4 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTrivia((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, options: item.options.map((o, oi) => (oi === optIdx ? val : o)) }
                                  : item
                              )
                            );
                          }}
                          className="flex-1 rounded-lg border border-white/15 bg-midnight px-2.5 py-1.5 text-xs text-ivory focus:border-gold focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <button
                onClick={() =>
                  setTrivia((prev) => [
                    ...prev,
                    {
                      id: `t_${Date.now()}`,
                      prompt: 'New custom question about AbdulAzeez & Nafisa...',
                      options: ['Option A', 'Option B', 'Option C', 'Option D'],
                      correctIndex: 0,
                      timeLimitSec: 20,
                      explanation: 'Custom host question!'
                    }
                  ])
                }
                className="flex items-center gap-2 rounded-xl border border-dashed border-gold/50 px-4 py-2.5 text-xs font-semibold text-gold-light hover:bg-gold/10"
              >
                <Plus className="h-4 w-4" /> Add Trivia Question
              </button>
            </>
          )}

          {tab === 'mostLikely' && (
            <>
              {mostLikely.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-white/10 bg-obsidian/60 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gold">Prompt {idx + 1}</span>
                    {mostLikely.length > 1 && (
                      <button
                        onClick={() => setMostLikely((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMostLikely((prev) => prev.map((item, i) => (i === idx ? { ...item, prompt: val } : item)));
                    }}
                    className="w-full rounded-lg border border-white/15 bg-midnight px-3 py-2 text-sm text-ivory focus:border-gold focus:outline-none"
                  />
                </div>
              ))}
              <button
                onClick={() =>
                  setMostLikely((prev) => [
                    ...prev,
                    { id: `ml_${Date.now()}`, prompt: 'Who in this room is most likely to...', timeLimitSec: 20 }
                  ])
                }
                className="flex items-center gap-2 rounded-xl border border-dashed border-gold/50 px-4 py-2.5 text-xs font-semibold text-gold-light hover:bg-gold/10"
              >
                <Plus className="h-4 w-4" /> Add Voting Prompt
              </button>
            </>
          )}

          {tab === 'hotSeat' && (
            <>
              {hotSeat.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-white/10 bg-obsidian/60 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gold">Hot Seat {idx + 1}</span>
                    {hotSeat.length > 1 && (
                      <button
                        onClick={() => setHotSeat((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) => {
                      const val = e.target.value;
                      setHotSeat((prev) => prev.map((item, i) => (i === idx ? { ...item, prompt: val } : item)));
                    }}
                    className="w-full rounded-lg border border-white/15 bg-midnight px-3 py-2 text-sm text-ivory focus:border-gold focus:outline-none"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => (
                      <input
                        key={optIdx}
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHotSeat((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, options: item.options.map((o, oi) => (oi === optIdx ? val : o)) }
                                : item
                            )
                          );
                        }}
                        className="rounded-lg border border-white/15 bg-midnight px-2.5 py-1.5 text-xs text-ivory focus:border-gold focus:outline-none"
                      />
                    ))}
                  </div>
                </div>
              ))}
              <button
                onClick={() =>
                  setHotSeat((prev) => [
                    ...prev,
                    {
                      id: `hs_${Date.now()}`,
                      prompt: 'What would AbdulAzeez pick if...',
                      options: ['Choice A', 'Choice B', 'Choice C', 'Choice D'],
                      timeLimitSec: 25
                    }
                  ])
                }
                className="flex items-center gap-2 rounded-xl border border-dashed border-gold/50 px-4 py-2.5 text-xs font-semibold text-gold-light hover:bg-gold/10"
              >
                <Plus className="h-4 w-4" /> Add Hot Seat Question
              </button>
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 px-5 py-4">
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
          </button>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-bold text-obsidian hover:bg-gold-light disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Questions'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
