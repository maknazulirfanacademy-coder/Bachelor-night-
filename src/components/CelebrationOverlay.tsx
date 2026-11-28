import React from 'react';
import { CheerEvent } from '../types';

export const CelebrationOverlay: React.FC<{ cheers: CheerEvent[] }> = ({ cheers }) => {
  if (!cheers.length) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {cheers.map((c, idx) => {
        const leftPct = 10 + ((c.id.charCodeAt(4) * 17 + idx * 23) % 80);
        return (
          <div
            key={c.id}
            style={{ left: `${leftPct}%` }}
            className="animate-float-up absolute bottom-16 flex flex-col items-center gap-1"
          >
            <span className="text-4xl drop-shadow-lg sm:text-5xl">{c.emoji}</span>
            <span className="rounded-full bg-obsidian/80 px-2.5 py-0.5 text-[11px] font-semibold text-gold-light border border-gold/30 whitespace-nowrap">
              {c.playerName}
            </span>
          </div>
        );
      })}
    </div>
  );
};
