import { api, ApiError, type GuessResponse, type InitResponse, type SubmissionView } from './api.js';
import { COLOR_EMOJI, COLOR_NAMES, GROUP_SIZE, formatTime } from '../shared/engine.js';

type View = 'play' | 'weave' | 'board';

type State = {
  init: InitResponse;
  tiles: string[];
  selected: string[];
  busy: boolean;
};

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string | boolean | number> = {},
  ...kids: (Node | string | null | undefined)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = String(v);
    else if (typeof v === 'boolean') {
      if (v) el.setAttribute(k, '');
    } else el.setAttribute(k, String(v));
  }
  for (const kid of kids) {
    if (kid === null || kid === undefined) continue;
    el.append(typeof kid === 'string' ? document.createTextNode(kid) : kid);
  }
  return el;
}

let state: State;
let toastTimer: number | undefined;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function toast(msg: string, ms = 1800) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), ms);
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, reduceMotion ? 0 : ms));

/* ---------- Rendering: play view ---------- */

function tileFontSize(word: string): string {
  const n = word.length;
  if (n <= 4) return '17px';
  if (n <= 6) return '15px';
  if (n <= 8) return '13px';
  return '11.5px';
}

/** Shrink any tile whose longest word still overflows, so words never break mid-word. */
function fitTiles() {
  document.querySelectorAll<HTMLElement>('#board .tile').forEach((el) => {
    const span = el.firstElementChild as HTMLElement | null;
    if (!span) return;
    let size = parseFloat(el.style.fontSize) || 14;
    while (span.scrollWidth > span.clientWidth + 0.5 && size > 8) {
      size -= 0.5;
      el.style.fontSize = `${size}px`;
    }
  });
}

function captureRects(): Map<string, DOMRect> {
  const m = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>('#board .tile').forEach((el) => {
    m.set(el.dataset.item ?? '', el.getBoundingClientRect());
  });
  return m;
}

/** FLIP: animate tiles from their previous positions to their new ones. */
function flip(before: Map<string, DOMRect>) {
  if (reduceMotion) return;
  document.querySelectorAll<HTMLElement>('#board .tile').forEach((el) => {
    const prev = before.get(el.dataset.item ?? '');
    if (!prev) return;
    const now = el.getBoundingClientRect();
    const dx = prev.left - now.left;
    const dy = prev.top - now.top;
    if (!dx && !dy) return;
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
      { duration: 320, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
    );
  });
}

function renderPlay(animateFrom?: Map<string, DOMRect>) {
  const { init, tiles, selected, busy } = state;
  const board = $('board');
  const over = init.status !== 'playing';

  board.replaceChildren();
  for (const g of init.solved) {
    board.append(
      h(
        'div',
        { class: `solved c${g.index}${isRevealOnly(g.index) ? ' revealed' : ''}`, 'data-group': g.index },
        h('b', {}, g.thread),
        h('span', {}, g.items.join(', '))
      )
    );
  }
  if (tiles.length) {
    const grid = h('div', { class: 'grid' });
    for (const it of tiles) {
      const on = selected.includes(it);
      const b = h('button', {
        class: `tile${on ? ' sel' : ''}`,
        type: 'button',
        'data-item': it,
        'aria-pressed': on,
        disabled: over || busy,
      }, h('span', {}, it));
      b.style.fontSize = tileFontSize(it);
      b.addEventListener('click', () => toggle(it));
      grid.append(b);
    }
    board.append(grid);
  }

  const dots = $('dots');
  dots.replaceChildren();
  for (let i = 0; i < init.maxMistakes; i++) {
    dots.append(h('span', { class: `dot${i >= init.maxMistakes - init.mistakes ? ' gone' : ''}` }));
  }
  $('mistakeLabel').textContent = over ? (init.status === 'won' ? 'Solved!' : 'Out of mistakes') : 'Mistakes left';
  ($('btnSubmit') as HTMLButtonElement).disabled = over || busy || selected.length !== GROUP_SIZE;
  ($('btnClear') as HTMLButtonElement).disabled = over || busy || selected.length === 0;
  ($('btnShuffle') as HTMLButtonElement).disabled = over || busy || tiles.length === 0;
  $('btnResult').hidden = !over;
  $('prompt').textContent = over
    ? init.status === 'won'
      ? 'You found every thread. Come back tomorrow!'
      : 'Better luck tomorrow. Here’s what you missed.'
    : init.author
      ? `Today’s puzzle was woven by u/${init.author}.`
      : 'Find four groups of four tiles that share a common thread.';

  fitTiles();
  if (animateFrom) flip(animateFrom);
}

let revealOnly = new Set<number>();
const isRevealOnly = (i: number) => revealOnly.has(i);

function renderHeader() {
  const { init } = state;
  $('dayLabel').textContent = `Puzzle for ${formatDay(init.day)}${init.author ? ` · by u/${init.author}` : ''}`;
  const chip = $('streakChip');
  if (init.streak > 0) {
    chip.hidden = false;
    chip.textContent = `🔥 ${init.streak}`;
    chip.title = `${init.streak}-day win streak`;
  } else {
    chip.hidden = true;
  }
}

function formatDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/* ---------- Interaction ---------- */

function toggle(item: string) {
  if (state.busy || state.init.status !== 'playing') return;
  const i = state.selected.indexOf(item);
  if (i >= 0) state.selected.splice(i, 1);
  else if (state.selected.length < GROUP_SIZE) state.selected.push(item);
  renderPlay();
}

function shuffleTiles() {
  const before = captureRects();
  const a = state.tiles;
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  renderPlay(before);
}

async function submit() {
  if (state.busy || state.selected.length !== GROUP_SIZE) return;
  state.busy = true;
  const picked = [...state.selected];
  renderPlay();
  let res: GuessResponse;
  try {
    res = await api.guess(picked);
  } catch (e) {
    state.busy = false;
    renderPlay();
    toast(e instanceof ApiError ? e.message : 'Something went wrong.');
    return;
  }

  if (res.result === 'invalid') {
    state.busy = false;
    if (res.repeat) toast('Already guessed that one');
    else toast(res.reason ?? 'Can’t submit that.');
    renderPlay();
    return;
  }

  // Hop the picked tiles in sequence so the result feels earned.
  picked.forEach((it, i) => {
    const el = document.querySelector<HTMLElement>(`#board .tile[data-item="${CSS.escape(it)}"]`);
    if (!el) return;
    el.style.animationDelay = `${i * 70}ms`;
    el.classList.add('hop');
  });
  await sleep(480);

  if (res.result !== 'correct') {
    picked.forEach((it) => {
      const el = document.querySelector<HTMLElement>(`#board .tile[data-item="${CSS.escape(it)}"]`);
      if (el) {
        el.classList.remove('hop');
        el.style.animationDelay = '';
        void el.offsetWidth;
        el.classList.add('shake');
      }
    });
    toast(res.result === 'one-away' ? 'One away…' : 'Not a group', 1500);
    await sleep(420);
  }

  const before = captureRects();
  const prevSolved = state.init.solved.length;
  state.init = {
    ...state.init,
    solved: res.solved,
    mistakes: res.mistakes,
    status: res.status,
    guesses: res.guesses,
    streak: res.streak,
    stats: res.stats,
    seconds: res.seconds,
    rank: res.rank,
  };
  const solvedItems = new Set(res.solved.flatMap((g) => g.items));
  state.tiles = state.tiles.filter((t) => !solvedItems.has(t));
  state.selected = res.result === 'correct' ? [] : state.selected;
  // On a loss the final guess is always a mistake, so every group past what the
  // player had already solved was revealed by the server and is shown muted.
  if (res.status === 'lost') {
    revealOnly = new Set(res.solved.slice(prevSolved).map((g) => g.index));
  }
  state.busy = false;
  renderHeader();
  renderPlay(before);
  if (res.status !== 'playing') {
    await sleep(res.status === 'won' ? 650 : 900);
    openResult();
  }
}

/* ---------- Result sheet ---------- */

function msUntilNextUtcDay(): number {
  const n = new Date();
  return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime();
}

function countdownText(): string {
  const ms = msUntilNextUtcDay();
  const hh = Math.floor(ms / 3600000);
  const mm = Math.floor((ms % 3600000) / 60000);
  return `Next puzzle in ${hh}h ${String(mm).padStart(2, '0')}m`;
}

function buildShareText(): string {
  const { init } = state;
  const rows = init.guesses.map((g) => g.map((i) => COLOR_EMOJI[i] ?? '⬜').join('')).join('\n');
  const result =
    init.status === 'won'
      ? `Solved with ${init.mistakes} mistake${init.mistakes === 1 ? '' : 's'}${init.seconds ? ` in ${formatTime(init.seconds)}` : ''}`
      : 'Unravelled today';
  const streak = init.streak > 1 ? `\n🔥 ${init.streak}-day streak` : '';
  return `🧵 Common Thread ${init.day}\n${result}${streak}\n\n${rows}`;
}

function openResult() {
  const { init } = state;
  const sheet = $('sheet');
  const won = init.status === 'won';
  const total = Math.max(1, init.stats.plays);
  const pct = Math.round((init.stats.solved / total) * 100);

  const grid = h('div', { class: 'emoji', 'aria-label': 'Your guesses' }, init.guesses.map((g) => g.map((i) => COLOR_EMOJI[i] ?? '⬜').join('')).join('\n'));
  const facts = h(
    'div',
    { class: 'facts' },
    h('div', {}, h('b', {}, init.streak ? `🔥 ${init.streak}` : '0'), 'streak'),
    h('div', {}, h('b', {}, `${pct}%`), 'solved today'),
    won && init.rank ? h('div', {}, h('b', {}, `#${init.rank}`), 'on the board') : null
  );
  const next = h('div', { class: 'next', id: 'countdown' }, countdownText());

  const shareBtn = h('button', { class: 'btn primary', type: 'button' }, 'Share result');
  const weaveBtn = h('button', { class: 'btn', type: 'button' }, 'Weave tomorrow’s puzzle');
  const closeBtn = h('button', { class: 'btn', type: 'button' }, 'Close');
  shareBtn.addEventListener('click', () => void shareResult(sheet, shareBtn));
  weaveBtn.addEventListener('click', () => {
    closeOverlay();
    setView('weave');
  });
  closeBtn.addEventListener('click', closeOverlay);

  sheet.replaceChildren(
    h('h2', { id: 'sheetTitle' }, won ? (init.mistakes === 0 ? 'Flawless!' : 'Threads untangled!') : 'Tangled up today'),
    h('div', { class: 'sub' }, won ? `${init.mistakes} mistake${init.mistakes === 1 ? '' : 's'}${init.seconds ? ` · ${formatTime(init.seconds)}` : ''}` : 'Every thread is revealed on the board.'),
    grid,
    facts,
    h('div', { class: 'actions' }, shareBtn, weaveBtn, closeBtn),
    next
  );
  $('overlay').hidden = false;
  shareBtn.focus();
}

function closeOverlay() {
  $('overlay').hidden = true;
}

async function shareResult(sheet: HTMLElement, btn: HTMLButtonElement) {
  btn.disabled = true;
  let text = buildShareText();
  let commented = false;
  try {
    const r = await api.share();
    text = r.text;
    commented = r.commented;
  } catch (e) {
    toast(e instanceof ApiError ? e.message : 'Couldn’t post to the thread.');
  }
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    /* clipboard may be blocked inside the post iframe */
  }
  btn.disabled = false;
  if (commented) toast(copied ? 'Posted to the thread and copied!' : 'Posted to the thread!', 2200);
  else if (copied) toast('Copied to clipboard!', 2000);
  if (!copied && !commented) {
    const ta = h('textarea', { readonly: true, 'aria-label': 'Result text' }, text);
    sheet.querySelector('.actions')?.before(ta);
    ta.select();
  }
}

/* ---------- Weave tab ---------- */

const PLACEHOLDERS = ['Easiest thread', 'Medium thread', 'Tricky thread', 'Trickiest thread'];

function buildWeaveForm() {
  const form = $('weaveForm');
  form.replaceChildren();
  for (let g = 0; g < 4; g++) {
    const four = h('div', { class: 'four' });
    for (let i = 0; i < GROUP_SIZE; i++) {
      four.append(h('input', { type: 'text', maxlength: 14, placeholder: `Tile ${i + 1}`, 'aria-label': `${COLOR_NAMES[g]} tile ${i + 1}`, 'data-g': g, 'data-i': i }));
    }
    const grp = h(
      'div',
      { class: `wg c${g}` },
      h('label', {}, `${COLOR_NAMES[g]} · ${PLACEHOLDERS[g]}`),
      h('input', { type: 'text', maxlength: 40, placeholder: 'What links them?', 'aria-label': `${COLOR_NAMES[g]} thread name`, 'data-g': g, 'data-t': 1 }),
      four
    );
    form.append(grp);
  }
  form.append(
    h('div', { class: 'err', id: 'weaveErr', role: 'alert' }),
    h('button', { class: 'btn primary', type: 'submit' }, 'Submit for voting'),
    h('p', { class: 'hint' }, 'One puzzle per day. Keep it friendly. Puzzles that break Reddit’s rules or Devvit rules will be removed.')
  );
}

async function onWeaveSubmit(ev: Event) {
  ev.preventDefault();
  const err = $('weaveErr');
  err.textContent = '';
  const groups = [0, 1, 2, 3].map((g) => ({
    thread: (document.querySelector<HTMLInputElement>(`input[data-g="${g}"][data-t]`)?.value ?? '').trim(),
    items: [0, 1, 2, 3].map((i) => document.querySelector<HTMLInputElement>(`input[data-g="${g}"][data-i="${i}"]`)?.value ?? ''),
  }));
  try {
    await api.submit(groups);
    toast('Submitted! Rally some votes.', 2200);
    buildWeaveForm();
    await loadSubs();
  } catch (e) {
    err.textContent = e instanceof ApiError ? e.message : 'Something went wrong.';
  }
}

async function loadSubs() {
  const box = $('subs');
  try {
    const { items } = await api.submissions();
    box.replaceChildren();
    if (!items.length) {
      box.append(h('div', { class: 'empty' }, 'No puzzles waiting yet. Be the first to weave one!'));
      return;
    }
    for (const s of items) box.append(subCard(s));
  } catch (e) {
    box.replaceChildren(h('div', { class: 'empty' }, e instanceof ApiError ? e.message : 'Couldn’t load puzzles.'));
  }
}

function subCard(s: SubmissionView): HTMLElement {
  const btn = h('button', { class: 'btn', type: 'button', disabled: s.mine || s.voted }, s.mine ? 'Yours' : s.voted ? 'Voted ✓' : '▲ Vote');
  const count = h('b', {}, `${s.votes} vote${s.votes === 1 ? '' : 's'}`);
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const r = await api.vote(s.id);
      count.textContent = `${r.votes} vote${r.votes === 1 ? '' : 's'}`;
      btn.textContent = 'Voted ✓';
    } catch (e) {
      btn.disabled = false;
      toast(e instanceof ApiError ? e.message : 'Couldn’t vote.');
    }
  });
  return h(
    'div',
    { class: 'entry' },
    h('div', { class: 'row' }, h('span', {}, `by u/${s.author}`), count),
    h('div', { class: 'tiles' }, ...s.tiles.map((t) => h('span', {}, t))),
    h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Threads stay secret until it plays.'), btn)
  );
}

/* ---------- Board tab ---------- */

async function loadBoard() {
  const list = $('boardList');
  const box = $('statsBox');
  try {
    const { rows } = await api.board();
    list.replaceChildren();
    if (!rows.length) list.append(h('li', {}, h('span', { class: 'rk' }, '–'), h('span', { class: 'nm' }, 'No solves yet. Be first!'), h('span')));
    for (const r of rows) {
      list.append(
        h(
          'li',
          { class: r.user === state.init.user ? 'me' : '' },
          h('span', { class: 'rk' }, `#${r.rank}`),
          h('span', { class: 'nm' }, `u/${r.user}`),
          h('span', { class: 'sc' }, `${r.mistakes} miss · ${formatTime(r.seconds)}`)
        )
      );
    }
    const st = state.init.stats;
    box.replaceChildren(h('h3', {}, 'How everyone did'));
    const max = Math.max(1, ...st.byMistakes);
    st.byMistakes.forEach((n, i) => {
      const bar = h('i', {});
      bar.style.width = `${Math.max(2, (n / max) * 100)}%`;
      box.append(h('div', { class: 'bar' }, h('span', {}, i === 0 ? 'Flawless' : `${i} mistake${i === 1 ? '' : 's'}`), bar, h('span', {}, String(n))));
    });
    box.append(h('p', { class: 'hint' }, `${st.solved} of ${st.plays} players solved today’s puzzle.`));
  } catch (e) {
    list.replaceChildren(h('li', {}, h('span'), h('span', { class: 'nm' }, e instanceof ApiError ? e.message : 'Couldn’t load the board.'), h('span')));
  }
}

/* ---------- Tabs ---------- */

function setView(v: View) {
  (['play', 'weave', 'board'] as View[]).forEach((name) => {
    $(`view-${name}`).hidden = name !== v;
    $(`tab-${name}`).setAttribute('aria-selected', String(name === v));
  });
  if (v === 'weave') void loadSubs();
  if (v === 'board') void loadBoard();
}

/* ---------- Boot ---------- */

async function boot() {
  document.querySelectorAll<HTMLButtonElement>('.tabs button').forEach((b) =>
    b.addEventListener('click', () => setView(b.dataset.view as View))
  );
  $('btnShuffle').addEventListener('click', shuffleTiles);
  $('btnClear').addEventListener('click', () => {
    state.selected = [];
    renderPlay();
  });
  $('btnSubmit').addEventListener('click', () => void submit());
  $('btnResult').addEventListener('click', openResult);
  $('overlay').addEventListener('click', (e) => {
    if (e.target === $('overlay')) closeOverlay();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeOverlay();
    const typing = document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'TEXTAREA';
    if (e.key === 'Enter' && !typing && $('overlay').hidden && !$('view-play').hidden) {
      void submit();
    }
  });
  $('weaveForm').addEventListener('submit', (e) => void onWeaveSubmit(e));
  buildWeaveForm();
  setInterval(() => {
    const c = document.getElementById('countdown');
    if (c) c.textContent = countdownText();
  }, 30000);

  try {
    const init = await api.init();
    state = { init, tiles: init.tiles, selected: [], busy: false };
    if (init.status === 'lost') {
      // Groups the player never solved themselves are rendered muted.
      const solvedByPlayer = new Set<number>();
      init.guesses.forEach((g) => {
        if (g.every((x) => x === g[0])) solvedByPlayer.add(g[0]!);
      });
      revealOnly = new Set(init.solved.map((g) => g.index).filter((i) => !solvedByPlayer.has(i)));
    }
    renderHeader();
    renderPlay();
  } catch (e) {
    $('dayLabel').textContent = 'Couldn’t load today’s puzzle';
    $('board').replaceChildren(
      h('div', { class: 'empty' }, e instanceof ApiError ? e.message : 'Something went wrong.'),
      h('button', { class: 'btn', type: 'button' }, 'Try again')
    );
    $('board').querySelector('button')?.addEventListener('click', () => location.reload());
  }
}

void boot();
