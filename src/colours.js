/* Pocket-Canvas — the colour picker used for cards, columns, shapes and lines
 * Copyright (c) 2026 Pocket-Designs <pocket-designs@proton.me>
 *
 * The same 51 colours as board icons (17 hues in a light, middle and deep shade), "No colour",
 * and any colour you like (picker or hex code). Opened from "More colours…" in a right-click
 * menu, the colour button on a selected card or shape, and the colour button in the line bar.
 */

// The board-icon palette lives in cards-extra.js; this copy keeps the picker working on its own.
const PICKER_COLOURS = (typeof BOARD_ICON_COLOURS !== 'undefined') ? BOARD_ICON_COLOURS : [
  ['#f19a93', '#d0453b', '#8f2a23'], ['#f2a77f', '#e0673a', '#9c4220'], ['#f3c97e', '#e8a33d', '#a8701f'],
  ['#ece17a', '#d9bf2b', '#8f7c14'], ['#bfdc7c', '#8fbc3a', '#5a7a22'], ['#94d3a6', '#5bb276', '#2f7346'],
  ['#8ccfc9', '#38a3a5', '#1f6a6b'], ['#8fd5ec', '#2fa9d6', '#1a6c8c'], ['#9bbcf0', '#3a7be0', '#22509c'],
  ['#a9a8ee', '#5a5bd1', '#353694'], ['#bdb2ee', '#6a5fd6', '#43389a'], ['#d3a6e6', '#9d4ec4', '#64287f'],
  ['#ecaad3', '#c4579f', '#85305f'], ['#f3a3b5', '#db4f74', '#93283f'], ['#d1b394', '#9a6b44', '#5e3e24'],
  ['#c9c2b8', '#8a7f70', '#57534e'], ['#e4e4e4', '#9a9a9a', '#2f2f2f']
];

// Is this colour dark enough to need white text on it?
function colourIsDark(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2] < 0.3;
}

let colourPopEl = null;
function closeColourPop() {
  if (colourPopEl) { colourPopEl.remove(); colourPopEl = null; }
}

// Show the picker near (x, y) in screen pixels. onPick(colour or null) is called for each choice.
function openColourPop(x, y, current, onPick, opts = {}) {
  closeColourPop();
  const cur = (current || '').toLowerCase();
  const pop = document.createElement('div');
  pop.className = 'colour-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', opts.title || 'Colour');
  const nameOf = (col) => (typeof colourName === 'function' ? colourName(col) : col);
  pop.innerHTML = `
    <div class="cp-head"><span>${esc(opts.title || 'Colour')}</span>
      <button class="cp-none${cur ? '' : ' on'}" data-cp-none title="No colour"><i></i>No colour</button></div>
    <div class="cp-grid">${[0, 1, 2].map((shade) => PICKER_COLOURS.map((h) => h[shade]).map((col) =>
      `<button class="cp-col${col === cur ? ' on' : ''}" data-col="${col}" style="--sw:${col}" title="${esc(nameOf(col))} ${col}" aria-label="${esc(nameOf(col))}"></button>`).join('')).join('')}</div>
    <div class="cp-custom">
      <span class="muted small">Your own colour</span>
      <input type="color" class="cp-picker" value="${safeColor(normaliseHex(cur) || '#3a7be0')}" title="Pick any colour">
      <input type="text" class="cp-hex" maxlength="7" spellcheck="false" value="${esc(cur)}" placeholder="#3a7be0" aria-label="Hex colour code">
    </div>`;
  document.body.appendChild(pop);
  colourPopEl = pop;
  const pick = (col, close = true) => {
    onPick(col);
    $$('.cp-col', pop).forEach((b) => b.classList.toggle('on', b.dataset.col === col));
    $('.cp-none', pop).classList.toggle('on', !col);
    if (close) closeColourPop();
  };
  pop.addEventListener('pointerdown', (e) => e.stopPropagation());
  pop.addEventListener('click', (e) => {
    const c = e.target.closest('[data-col]');
    if (c) pick(c.dataset.col);
    if (e.target.closest('[data-cp-none]')) pick(null);
  });
  // The colour wheel applies when you close it, and the picker stays open until you click away.
  $('.cp-picker', pop).addEventListener('change', (e) => { $('.cp-hex', pop).value = e.target.value; pick(e.target.value, false); });
  const hexIn = $('.cp-hex', pop);
  const useHex = () => {
    const hex = normaliseHex(hexIn.value);
    if (hex) pick(hex); else { hexIn.classList.add('bad'); toast('That isn’t a colour code — try something like #3a7be0'); }
  };
  hexIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); useHex(); } if (e.key === 'Escape') closeColourPop(); });
  hexIn.addEventListener('input', () => hexIn.classList.remove('bad'));
  pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeColourPop(); } });
  // Keep it on screen.
  const r = pop.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  pop.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  return pop;
}
document.addEventListener('pointerdown', (e) => { if (colourPopEl && !colourPopEl.contains(e.target)) closeColourPop(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && colourPopEl) closeColourPop(); }, true);

// Colour button on a selected card (shapes, columns and any card that takes a colour).
function openCardColour(c, btn) {
  const ids = selected.has(c.id) ? [...selected] : [c.id];
  const r = btn.getBoundingClientRect();
  openColourPop(r.left, r.bottom + 6, c.color, (col) => setColor(ids, col),
    { title: c.type === 'shape' ? 'Shape colour' : c.type === 'column' ? 'Column colour' : 'Colour' });
}
