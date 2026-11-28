import { EVENT_META } from '../../shared/gameData.mjs';
import { RoomState } from '../types';

function esc(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadKeepsakeTribute(state: RoomState) {
  const dateStr = new Date().toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const rowsHtml = state.leaderboard
    .map(
      (p, idx) => `
      <tr>
        <td>#${idx + 1}</td>
        <td>${esc(p.emoji)} ${esc(p.name)} ${p.isGroom ? '<strong>(The Groom)</strong>' : ''}</td>
        <td>${p.score.toLocaleString()} pts</td>
        <td>${p.correctCount} trivia · ${p.hotSeatMatches} groom matches</td>
      </tr>`
    )
    .join('');

  const wishesHtml = state.felicitations
    .map(
      (f) => `
      <div class="wish ${f.pinned ? 'pinned' : ''}">
        <div class="wish-head">
          <span>${esc(f.authorEmoji)} <strong>${esc(f.authorName)}</strong></span>
          <span class="tag">${esc(f.tag)}</span>
        </div>
        <p>${esc(f.message)}</p>
        <div class="reactions">❤️ ${f.reactions.heart} · 🔥 ${f.reactions.fire} · 🤲 ${f.reactions.pray} · 😂 ${f.reactions.laugh}</div>
      </div>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(EVENT_META.coupleTitle)} — Bachelor's Night Keepsake Tribute</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #090d16; color: #faf7f0; margin: 0; padding: 32px 16px; }
    .wrap { max-width: 820px; margin: 0 auto; background: #11192b; border: 1px solid rgba(212,175,55,0.35); border-radius: 20px; padding: 32px; }
    h1, h2 { color: #f5da81; margin-top: 0; }
    .hero { text-align: center; border-bottom: 1px solid rgba(212,175,55,0.22); padding-bottom: 24px; margin-bottom: 24px; }
    .credit { display: inline-block; padding: 6px 14px; border-radius: 999px; background: rgba(212,175,55,0.16); border: 1px solid rgba(212,175,55,0.45); color: #f5da81; font-weight: 700; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 28px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid rgba(255,255,255,0.08); }
    th { color: #d4af37; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; }
    .wish { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 14px; padding: 16px; margin-bottom: 12px; }
    .wish.pinned { border-color: rgba(212,175,55,0.6); background: rgba(212,175,55,0.08); }
    .wish-head { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; margin-bottom: 8px; }
    .tag { font-size: 11px; padding: 2px 8px; border-radius: 999px; background: rgba(16,185,129,0.2); color: #6ee7b7; }
    .reactions { font-size: 12px; color: #cbd5e1; }
    footer { text-align: center; margin-top: 28px; font-size: 13px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="hero">
      <div class="credit">${esc(EVENT_META.creatorTribute)}</div>
      <h1 style="font-size: 36px; margin: 16px 0 8px;">💍 ${esc(EVENT_META.coupleTitle)}</h1>
      <p style="margin: 0; color: #cbd5e1;">Bachelor's Night Keepsake Tribute · Room ${esc(state.code)} · ${esc(dateStr)}</p>
      <p style="margin: 10px 0 0; font-style: italic; color: #f5da81;">"${esc(EVENT_META.blessingLine)}"</p>
    </div>

    <h2>🏆 Final Brotherhood Leaderboard</h2>
    <table>
      <thead><tr><th>Rank</th><th>Brother</th><th>Score</th><th>Highlights</th></tr></thead>
      <tbody>${rowsHtml || '<tr><td colspan="4">No players recorded</td></tr>'}</tbody>
    </table>

    <h2>💌 Felicitations, Prayers &amp; Marriage Advice</h2>
    ${wishesHtml}

    <footer>
      Prepared with pride by <strong>${esc(EVENT_META.creatorName)}</strong> in felicitation with <strong>${esc(EVENT_META.groom)}</strong> on his union with <strong>${esc(EVENT_META.bride)}</strong>.
    </footer>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Nafisa-AbdulAzeez-Bachelors-Night-Tribute-${state.code}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
