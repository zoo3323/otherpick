// 같은 AI에 똑같은 질문을 한국어, 일본어, 영어로 물었을 때 맨 먼저 추천한 것을 견준다. 결과는 src/data/same.json
// 똑같은 질문은 GenRank 가 같은 이름을 붙여 둔 것만 쓴다: face-washes-ko, face-washes-ja, face-washes
// 세 언어를 모두 같은 주에 물은 답만 견준다. 한국어는 매주 측정하므로 일본어를 측정한 그 주의 답을 따로 받아 둔다.
// 이름의 한국어 표기, 브랜드, 브랜드가 처음 나온 나라는 사람이 확인해 content/same-names.json 에 적는다.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const read = (p, fallback) => (fs.existsSync(at(p)) ? JSON.parse(fs.readFileSync(at(p), 'utf8')) : fallback);
const LANGS = ['ko', 'ja', 'en'];

/** 답에서 맨 먼저 추천한 것의 이름. 가게 이름처럼 제품도 브랜드도 아닌 것(shop)은 건너뛴다. */
export function firstOf(response, names = {}) {
  if (response?.status !== 'ok') return null;
  return (response.entities ?? []).filter((e) => Number.isFinite(e.rank) && !names[e.name]?.shop).reduce((m, e) => (m && m.rank <= e.rank ? m : e), null)?.name ?? null;
}

/**
 * answers: { ko, ja, en } 언어마다 질문 결과 배열. names: { 이름: { ko, brand, from } }, slugOf: 품목 키 → 사이트 품목
 * later: 같은 한국어 질문을 나중 주에 다시 물은 결과. AI 답은 다시 물을 때마다 바뀌므로, 언어를 바꿨을 때와 견줄 잣대로 쓴다.
 */
export function buildSame(answers, names, slugOf, later = []) {
  const by = Object.fromEntries(LANGS.map((l) => [l, new Map((answers[l] ?? []).map((r) => [r.question.slug, r]))]));
  const missing = new Set(), questions = [], week = LANGS.map((l) => (answers[l] ?? []).map((r) => r.week_start).sort().at(-1)).sort()[0] ?? null;
  const laterWeek = later.map((r) => r.week_start).sort().at(-1) ?? null;
  const again = new Map(laterWeek > week ? later.filter((r) => r.week_start === laterWeek).map((r) => [r.question.slug, r]) : []);
  for (const [slug, ko] of by.ko) {
    const base = slug.replace(/-ko$/, ''), trio = [ko, by.ja.get(`${base}-ja`), by.en.get(base)];
    const item = trio[1]?.question.categories?.map((c) => slugOf[c]).find(Boolean);
    // 주가 섞이면 언어 때문에 다른지 날짜 때문에 다른지 알 수 없다.
    if (!item || trio.some((r) => r?.week_start !== week)) continue;
    const rows = [];
    for (const m of ko.models ?? []) {
      const picks = trio.map((r) => firstOf(r.responses.find((x) => x.model_id === m.model_id), names));
      if (!picks.every(Boolean)) continue;
      const cells = picks.map((name) => { const w = names[name]; if (!w) missing.add(name); return { name, ko: w?.ko ?? name, brand: w?.brand ?? name, from: w?.from ?? null }; });
      const re = again.get(slug), name = re && firstOf(re.responses.find((x) => x.model_id === m.model_id), names), brand = name && (names[name]?.brand ?? name);
      if (name && !names[name]) missing.add(name);
      rows.push({ ai: m.name, kinds: new Set(cells.map((c) => c.brand)).size, cells, ...(brand && { again: brand === cells[0].brand }) });
    }
    if (rows.length) questions.push({ slug: base, item, texts: trio.map((r) => r.question.text), rows: rows.sort((a, b) => (a.ai < b.ai ? -1 : 1)) });
  }
  const seen = new Map();
  for (const r of questions.flatMap((q) => q.rows)) seen.set(r.ai, (seen.get(r.ai) ?? 0) + 1);
  // 몇 번 묻지 않은 AI는 견주기에 모자라서 뺀다.
  const enough = new Set([...seen].filter(([, n]) => n >= questions.length / 2).map(([ai]) => ai));
  const kept = questions.map((q) => ({ ...q, rows: q.rows.filter((r) => enough.has(r.ai)) })).filter((q) => q.rows.length);
  const twice = kept.flatMap((q) => q.rows).filter((r) => 'again' in r), alike = (n) => twice.filter((r) => r.cells[n].brand === r.cells[0].brand).length;
  // 다시 물은 답이 있는 것만 놓고, 첫 추천 브랜드가 처음과 같은 횟수: 한국어로 다시, 일본어로, 영어로
  const repeat = twice.length ? { week: laterWeek, total: twice.length, ko: twice.filter((r) => r.again).length, jp: alike(1), us: alike(2) } : null;
  return { week, repeat, asked: questions.length * enough.size, ais: [...enough].sort(), questions: kept.sort((a, b) => (a.slug < b.slug ? -1 : 1)), missing: [...missing] };
}

/** 브랜드를 아직 적지 않은 이름은 다른 브랜드로 세어져 숫자가 틀린다. 같은 주를 견준 전 결과가 있으면 이름을 적을 때까지 그것을 그대로 쓴다. */
export const settle = (before, data, missing) => (missing.length && before?.week === data.week ? before : data);

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const load = (l) => { const d = at(`../data/raw/${l}`); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => /^a_.*\.json$/.test(f)).sort().flatMap((f) => JSON.parse(fs.readFileSync(`${d}/${f}`, 'utf8'))) : []; };
  const slugOf = Object.fromEntries(read('content/items.config.json').items.map((i) => [i.key, i.slug]));
  const korean = Object.values(read('../data/raw/ko/same_week.json', { items: {} }).items).filter((r) => r.question);
  const { missing, ...made } = buildSame({ ko: korean, ja: load('ja'), en: load('en') }, read('content/same-names.json', {}), slugOf, [...load('ko'), ...Object.values(read('../data/raw/ko/again.json', { items: {} }).items).filter((r) => r.question)]);
  const data = settle(read('src/data/same.json', null), made, missing);
  if (data !== made) console.log('정리할 이름이 있어 언어 비교는 전에 만든 것을 그대로 둠');
  fs.writeFileSync(at('src/data/same.json'), JSON.stringify(data, null, 1) + '\n');
  const rows = data.questions.flatMap((q) => q.rows), n = (k) => rows.filter((r) => r.kinds === k).length;
  console.log(`${data.week} 주 같은 질문 ${data.questions.length}개, 물은 답 ${data.asked}번, AI ${data.ais.length}개, 견준 답 ${rows.length}번: 모두 같음 ${n(1)}, 둘만 같음 ${n(2)}, 모두 다름 ${n(3)}`);
  if (data.repeat) console.log(`다시 물은 ${data.repeat.total}번 중 같은 브랜드: 한국어 ${data.repeat.ko}, 일본어 ${data.repeat.jp}, 영어 ${data.repeat.us}`);
  console.log(`정리할 이름 ${missing.length}개`); for (const m of missing) console.log(`- ${m}`);
}
