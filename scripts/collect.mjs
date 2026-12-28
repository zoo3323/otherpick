// 일본어 지수와 영어(북미) 지수의 제품 질문과 AI 답변 원문을 받아 data/raw/ja, data/raw/en 에 저장한다.
// 한국어는 두 언어에 똑같은 질문이 있는 것만, 일본어를 측정한 그 주의 답으로 받는다. 같은 주에 언어만 바꿔 물은 답을 견주려는 것이다.
// 한국어 순위는 매주 나오므로 품목마다 주별 순위도 받아 1위가 언제 바뀌었는지 보여준다.
// 사이트에 쓰는 품목의 질문만 받는다. 질문 목록에는 품목이 적혀 있지 않아서 품목마다 하나씩 물어 모은다.
// 이어받기가 된다: 이미 받은 질문은 건너뛰고, 하루 한도를 넘지 않게 멈춘다. 키는 .env에서만 읽고 절대 출력하지 않는다.
// 사용: node scripts/collect.mjs [--lang ja,en] [--max 950] [--reserve 50] [--only <질문 slug>]
import fs from 'node:fs';
import { genrank, lastWeek, PAUSE, quota, readJson, ROOT, sleep } from '../web/src/lib/genrank-api.js';
process.chdir(ROOT);

const opt = (name, fallback) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : fallback; };
const LANGS = opt('lang', 'ja,en,ko').split(','), ONLY = opt('only', null);
const RESERVE = Number(opt('reserve', 50));
let budget = Number(opt('max', 950));
const BATCH = 40;
const dirOf = (lang) => `data/raw/${lang}`;
// 마지막으로 확인한 측정 주. 그보다 오래된 답은 받은 것으로 치지 않는다.
const runs = fs.existsSync('data/raw/runs.json') ? readJson('data/raw/runs.json') : {};

/** 이 나라에서 다루는 품목의 질문. 새 측정이 나오면 질문도 바뀌므로 다시 묻는다. 중간에 끊겨도 받은 품목은 남는다. */
const COUNTRY = { ja: 'jp', en: 'us' };
const config = readJson('web/content/items.config.json').items;
async function siteQuestions(lang) {
  const file = `${dirOf(lang)}/site_questions.json`, week = lastWeek(runs[lang]);
  const locals = readJson(`web/content/${COUNTRY[lang]}/items.json`), keys = config.filter((i) => locals[i.slug]).map((i) => i.key);
  let kept = fs.existsSync(file) ? readJson(file) : null;
  if (!kept || (week && kept.week !== week)) kept = { week, keys: {} };
  for (const key of keys) {
    if (kept.keys[key]) continue;
    const r = await genrank.questions(key, lang);
    if (!r) return null;
    budget -= 1;
    kept.keys[key] = r.questions.filter((q) => q.status === 'active' && !q.region_id).map((q) => q.slug);
    fs.writeFileSync(file, JSON.stringify(kept)); await sleep(PAUSE);
  }
  return [...new Set(keys.flatMap((k) => kept.keys[k]))];
}
const received = (lang) => { const week = lastWeek(runs[lang]); return new Set(fs.readdirSync(dirOf(lang)).filter((f) => /^a_.*\.json$/.test(f)).flatMap((f) => readJson(`${dirOf(lang)}/${f}`).filter((x) => !week || x.week_start >= week).map((x) => x.question.slug))); };

/** 일본어와 영어에 같은 이름으로 있는 질문(face-washes-ja, face-washes)의 한국어 짝(face-washes-ko). 한국어에 없는 것은 적어 두고 다시 묻지 않는다. */
const NONE = 'data/raw/ko/none.json', SAME = 'data/raw/ko/same_week.json', HISTORY = 'data/raw/ko/history.json', AGAIN = 'data/raw/ko/again.json';
function twins() {
  const [ja, en] = ['ja', 'en'].map((l) => (fs.existsSync(dirOf(l)) ? received(l) : new Set())), none = new Set(fs.existsSync(NONE) ? readJson(NONE) : []);
  return [...ja].filter((s) => s.endsWith('-ja') && en.has(s.slice(0, -3))).map((s) => `${s.slice(0, -3)}-ko`).filter((s) => !none.has(s));
}

const jobs = [];
let cut = false; // 한도 때문에 다 받지 못하고 멈췄는지
for (const lang of LANGS.filter((l) => l !== 'ko')) {
  fs.mkdirSync(dirOf(lang), { recursive: true });
  const done = received(lang);
  if (ONLY) { if (!done.has(ONLY)) jobs.push({ lang, slugs: [ONLY] }); continue; }
  const questions = await siteQuestions(lang);
  if (!questions) { cut = true; continue; }
  const slugs = questions.filter((q) => !done.has(q));
  jobs.push({ lang, slugs });
  console.log(`${lang}: 사이트용 질문 ${questions.length}, 받은 것 ${questions.length - slugs.length}, 받을 것 ${slugs.length}`);
}

const got = {}, missing = [];
collect: for (const { lang, slugs } of jobs) {
  while (slugs.length) {
    const room = Math.min(budget, quota.left == null ? 1 : quota.left - (ONLY ? 0 : RESERVE));
    if (room <= 0) { console.log(`멈춤: 남은 하루 한도 ${quota.left}, 예비분 ${RESERVE}`); break collect; }
    const batch = slugs.splice(0, Math.min(BATCH, room));
    const r = await genrank.results(batch, lang);
    if (!r) break collect;
    if (r.results.length) fs.writeFileSync(`${dirOf(lang)}/a_${Date.now()}.json`, JSON.stringify(r.results));
    got[lang] = (got[lang] ?? 0) + r.results.length; budget -= batch.length; missing.push(...(r.missing ?? []));
    console.log(lang, '+', r.results.length, '남은 하루', quota.left, '이번 달', quota.month);
    await sleep(PAUSE);
  }
}

/** 하나씩 받아 파일에 쌓는다. 한도가 모자라면 다음에 이어받는다. */
async function each(file, week, keys, get) {
  let kept = fs.existsSync(file) ? readJson(file) : null;
  if (!kept || kept.week !== week) kept = { week, items: {} };
  let n = 0;
  for (const key of keys.filter((k) => !(k in kept.items))) {
    if (budget <= 0 || (quota.left != null && quota.left <= RESERVE)) { console.log(`멈춤: ${file} 나머지는 다음에 받는다`); cut = true; break; }
    let r;
    try { r = await get(key); } catch (e) { if (!/^4/.test(e.message)) throw e; r = {}; } // 그 주에 없는 질문
    if (!r) { cut = true; break; }
    kept.items[key] = r; budget -= 1; n += 1;
    fs.writeFileSync(file, JSON.stringify(kept)); await sleep(PAUSE);
  }
  if (n) console.log(`${file}: ${n}개 받음, 남은 하루 ${quota.left}`);
}
if (LANGS.includes('ko') && !ONLY) {
  fs.mkdirSync(dirOf('ko'), { recursive: true });
  const same = lastWeek(runs.ja);
  if (same && same === lastWeek(runs.en)) await each(SAME, same, twins(), (slug) => genrank.resultsAt(slug, 'ko', same));
  // 같은 한국어 질문을 가장 최근 주에 다시 물은 답. 같은 말로 다시 물어도 답이 얼마나 바뀌는지 재는 잣대다.
  const latest = lastWeek(runs.ko);
  if (same && latest > same) await each(AGAIN, latest, twins(), (slug) => genrank.resultsAt(slug, 'ko', latest));
  const locals = readJson('web/content/jp/items.json');
  await each(HISTORY, lastWeek(runs.ko), config.filter((i) => locals[i.slug]).map((i) => i.key), (key) => genrank.history(key, 'ko', 8));
}
console.log(JSON.stringify({ 이번에받음: got, 못받음: missing, 사이트용남음: jobs.reduce((n, j) => n + j.slugs.length, 0), 하루남음: quota.left, 달남음: quota.month }));
// 자동 갱신은 다 받았을 때만 화면 데이터를 바꾼다.
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `complete=${!cut && jobs.every((j) => !j.slugs.length)}\n`);
