import { addAfter, read, has, toggle, remember, note } from './list.js';
import { nameNodes } from './names.js';
import { COUNTRIES } from '../lib/countries.js';
import { t } from '../lib/copy-ui.js';
import { openFor } from './tabs.js';
import { reveal } from './pager.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* 담은 것 */
export function refreshList() {
  const n = read().length;
  for (const el of $$('[data-list-count]')) { el.textContent = n; el.hidden = n === 0; }
  for (const b of $$('[data-save]')) {
    const on = has(b.dataset);
    b.setAttribute('aria-pressed', on);
    $('span', b).textContent = on ? t('list.saved') : t('list.save');
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-save]');
  if (!b) return;
  const { country, slug, local, ko, kind, noun, href, rank } = b.dataset;
  const r = toggle({ country, slug, local, ko, kind, noun, href, rank: Number(rank) || null });
  if (!r.ok) { $('span', b).textContent = t('list.blocked'); return; }
  refreshList();
});
addEventListener('pageshow', refreshList);
addEventListener('storage', refreshList);

/* 보내기: 휴대폰의 보내기 화면을 열고, 없으면 주소를 복사한다 */
export async function send(button, data) {
  const label = $('span', button), before = label.textContent;
  const say = (text) => { label.textContent = text; setTimeout(() => { label.textContent = before; }, 2400); };
  if (navigator.share) { try { await navigator.share(data); } catch {} return; }
  try { await navigator.clipboard.writeText([data.text, data.url].filter(Boolean).join('\n')); say(t('share.copied')); } catch { say(t('share.failed')); }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-share]');
  if (b) send(b, { title: b.dataset.title, text: b.dataset.title, url: new URL(b.dataset.share, location.origin).href });
});

/* 근거를 담은 창 */
const openNote = (box) => { if (box.open) return; box.showModal(); $('h2', box)?.focus({ preventScroll: true }); };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-note]'); if (b) return openNote(document.getElementById(b.dataset.note));
  const box = e.target.closest('.note-box'); if (box && (e.target === box || e.target.closest('[data-note-close]'))) box.close(); // 창 바깥을 눌러도 닫힌다
});
/* 주소 끝이 가리키는 것이 다른 탭이나 창, 다른 쪽에 있으면 거기를 연다 */
const follow = () => { const el = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (!el) return; openFor(el); const box = el.closest('.note-box'); if (box) openNote(box); reveal(el); };
addEventListener('hashchange', follow); follow();

const seen = $('[data-seen]');
if (seen) remember({ slug: seen.dataset.seen, country: seen.dataset.seenCountry });

/* 인터넷이 끊겼거나 측정한 지 45일이 넘었으면 화면 맨 위에 알린다 */
const notice = $('[data-notice]');
let failed = null; // 새 순위를 받다가 실패한 날. .github/workflows/refresh.yml 이 적는다
fetch('/status.json', { cache: 'no-cache' }).then((r) => r.json()).then((s) => { if (s.ok === false) { failed = s.at ?? ''; tell(); } }).catch(() => {});
let stale = null; // 새로 받지 못해 저장본을 보여주는 까닭
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.stale) { stale = e.data.stale; tell(); } });
function tell() {
  const old = notice.dataset.weeks && Date.now() - Date.parse(notice.dataset.weeks) > 45 * 864e5;
  const text = !navigator.onLine ? t('net.offline') : stale ? t(`net.${stale === 'offline' ? 'slow' : stale}`) : failed !== null ? t('net.failed', { day: failed }) : old ? t('net.old') : '';
  notice.textContent = text;
  if (navigator.onLine && stale) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: t('net.retry') }); b.onclick = () => location.reload(); notice.append(' ', b); }
  else if (text && navigator.onLine) notice.append(' ', Object.assign(document.createElement('a'), { href: 'https://www.genrank.com/ko-kr', target: '_blank', rel: 'noopener', textContent: 'GenRank.com' }));
  notice.hidden = !text;
}
addEventListener('online', tell); addEventListener('offline', tell); tell();

/* 직원에게 보여주기 */
const dlg = $('#show'), card = $('[data-show-card]'), local = $('[data-show-local]'), ask = $('[data-show-ask]');
let place = COUNTRIES.jp; // 지금 보여주는 상품의 나라
const turnBtn = $('[data-show-turn]'), speakBtn = $('[data-show-speak]');
function fit() {
  if (!dlg.open) return;
  // 낱말이 중간에서 끊기지 않으면서 칸을 가장 크게 채우는 크기를 찾는다. 뒤집는 중에도 맞게 재려고 계산된 폭을 쓴다.
  const box = local.parentElement, px = (el) => parseFloat(getComputedStyle(el).width);
  const w = px(box), h = box.clientHeight, words = $$('.t', local);
  let lo = 14, hi = 320;
  local.style.overflowWrap = 'normal';
  const ok = (size) => { local.style.fontSize = size + 'px'; return local.offsetHeight <= h && words.every((word) => px(word) <= w + 0.1); };
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(mid)) lo = mid; else hi = mid; }
  if (!ok(lo)) local.style.overflowWrap = 'anywhere';
}
const answers = $('[data-show-answers]'), askBtns = $$('[data-ask]', dlg), answerBtns = $$('[data-answer]', dlg), reply = $('[data-show-reply]'), koLine = $('[data-show-ko]');
function setAsk(i) {
  askBtns.forEach((o, n) => o.setAttribute('aria-pressed', n === i));
  ask.textContent = askBtns[i].dataset.ask;
  answerBtns.forEach((o, n) => { [o.textContent, o.dataset.answer] = place.answers[askBtns[i].dataset.answers][n]; }); // 질문마다 고를 답이 다르다
  setAnswer(null);
  fit();
}
export const NO = [t('answer.no'), t('answer.none')];
export const YES = [t('answer.yes'), t('answer.follow'), t('answer.near'), t('answer.this')];
function setAnswer(b) {
  for (const o of answerBtns) o.setAttribute('aria-pressed', o === b);
  reply.textContent = b ? t('show.reply', { answer: b.dataset.answer }) : '';
  koLine.hidden = !!b;
  if (b) note(now, b.dataset.answer);
  if (b && now !== first && YES.includes(b.dataset.answer)) {
    const { country, slug, local, ko, kind, noun, href, rank } = now;
    if (addAfter(first, { country, slug, local, ko, kind, noun, href, rank: Number(rank) || null }, b.dataset.answer)) { refreshList(); reply.textContent = `${t('show.reply', { answer: b.dataset.answer })}. ${t('show.added')}`; }
  }
  offer(!!b && NO.includes(b.dataset.answer));
}
/* 직원이 없다고 하면 쓰임이 같은 다음 제품을 바로 이어서 보여준다. 다 보여줬으면 비슷한 상품을 묻는다. */
const nextBox = $('[data-show-next]'), askBox = $('[data-show-asks]'), tourBtn = $('[data-show-tour]');
let now = null, first = null, rest = [], tour = null; // first: 처음 보여준 것. // tour: 담은 것을 차례로 보여줄 때 { list, at }
/** "2위 라운드랩 보여주기". 순위 밖이면 이름만 */
export const nextText = (p) => t(p.rank ? 'show.next' : 'show.nextPlain', { rank: p.rank, name: p.ko || p.local });
function offer(on) {
  nextBox.hidden = !on; askBox.hidden = on;
  if (!on) return;
  const p = rest[0], last = askBtns.at(-1), b = document.createElement('button');
  b.type = 'button'; b.className = 'primary';
  b.textContent = p ? nextText(p) : last.textContent;
  b.onclick = () => { if (p) { rest = rest.slice(1); present({ ...now, ...p }); } else setAsk(askBtns.length - 1); };
  nextBox.replaceChildren(b);
  fit();
}
for (const b of answerBtns) b.addEventListener('click', () => setAnswer(b));

function turn(on) {
  answers.hidden = !on;
  card.classList.toggle('turned', on);
  turnBtn.setAttribute('aria-pressed', on);
  $('span', turnBtn).textContent = on ? t('show.turnBack') : t('show.turn');
  setAnswer(null);
  fit();
}
function voice() {
  const mine = window.speechSynthesis?.getVoices().filter((v) => v.lang.startsWith(place.lang)) ?? [];
  return mine.find((v) => v.lang.replace('_', '-') === place.voice && v.default) || mine.find((v) => v.lang.replace('_', '-') === place.voice) || mine[0];
}
function showVoice() { speakBtn.hidden = !voice(); }
if (window.speechSynthesis) { showVoice(); speechSynthesis.addEventListener?.('voiceschanged', showVoice); }

/** 상품 하나를 안내판에 띄운다. 돌려놓은 방향은 그대로 둔다. */
function present(p) {
  now = p;
  place = COUNTRIES[p.country] ?? COUNTRIES.jp;
  local.replaceChildren(...nameNodes(p.local, place.lang));
  for (const el of [ask, local, answers]) el.lang = place.lang;
  $('[data-show-point]').textContent = place.point;
  showVoice();
  koLine.textContent = p.ko || '';
  const asks = p.kind === 'brand' && p.noun ? place.ask.brand(p.noun) : place.ask.product;
  askBtns.forEach((o, i) => { [o.dataset.ask, o.textContent, o.dataset.answers] = asks[i]; });
  if (p.color) dlg.style.setProperty('--line', p.color);
  setAsk(0);
}
function open(p, next = []) {
  rest = next;
  now = first = p; awake(true);
  if (!dlg.open) { dlg.showModal(); turn(false); }
  present(p);
  document.fonts?.ready.then(fit);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-show]');
  if (!b || e.target.closest('a')) return;
  const { next, show, ...p } = b.dataset;
  tour = null; tourBtn.hidden = true;
  open(p, next ? JSON.parse(next) : []);
});
/** 담은 것을 하나씩 차례로 보여준다. list: [{ ...상품, next: [다른 순위] }] */
export function startTour(list) { tour = { list, at: 0 }; step(); }
function step() {
  const { list, at } = tour, { next, ...p } = list[at];
  open(p, next);
  tourBtn.hidden = at + 1 >= list.length;
  $('span', tourBtn).textContent = t('show.tour', { at: at + 2, total: list.length });
}
tourBtn.addEventListener('click', () => { tour.at += 1; step(); });
addEventListener('resize', fit);
turnBtn.addEventListener('click', () => turn(!card.classList.contains('turned')));
$('[data-show-close]').addEventListener('click', () => dlg.close());
dlg.addEventListener('close', () => { window.speechSynthesis?.cancel(); awake(false); });
/* 직원이 보는 동안 화면이 꺼지지 않게 한다 */
let lock = null;
async function awake(on) { try { if (on) lock ??= await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch {} }
addEventListener('visibilitychange', () => { lock = null; if (dlg.open && !document.hidden) awake(true); });
askBtns.forEach((b, i) => b.addEventListener('click', () => setAsk(i)));
speakBtn.addEventListener('click', () => {
  const u = new SpeechSynthesisUtterance(`${local.textContent}${place.stop}${ask.textContent}`);
  u.lang = place.voice; u.voice = voice(); u.rate = 0.9;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
});

/* 고른 그림이 다음 화면으로 이어지게 한다 */
const slugOf = (url) => url && new URL(url).pathname.match(/^\/(?:jp|us)\/([^/]+)\//)?.[1];
const mark = (slug) => { const img = slug && $(`[data-item-img="${CSS.escape(slug)}"]`); if (img) img.style.viewTransitionName = 'item'; return img; };
addEventListener('pageswap', (e) => { if (e.viewTransition && !slugOf(location.href)) mark(slugOf(e.activation?.entry?.url)); });
addEventListener('pagereveal', async (e) => {
  if (!e.viewTransition || slugOf(location.href)) return;
  const img = mark(slugOf(window.navigation?.activation?.from?.url));
  await e.viewTransition.finished; if (img) img.style.viewTransitionName = '';
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js?v=' + document.documentElement.dataset.version));
