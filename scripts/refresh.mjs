// 새 측정이 나왔는지 GET /runs 로 보고, 나온 언어만 품목 순위와 답변을 다시 받는다. 새 측정이 없으면 받지 않는다.
// 받은 응답은 data/raw 에 저장해 두고 쓴다. 사이트는 이 파일로 만들고, 사용자 브라우저는 API를 부르지 않는다.
// 사용: node scripts/refresh.mjs [--force] [--max 950]
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { api, lastWeek, PAUSE, readJson, ROOT, sleep } from './api.mjs';
process.chdir(ROOT);
fs.mkdirSync('data/raw', { recursive: true });
const FILES = { ko: 'categories.json', ja: 'categories_ja.json', en: 'categories_en.json' };
const save = (file, value) => { fs.writeFileSync(`${file}.tmp`, JSON.stringify(value)); fs.renameSync(`${file}.tmp`, file); };
const force = process.argv.includes('--force');
const at = process.argv.indexOf('--max'), max = at > 0 ? process.argv[at + 1] : '950';
const runsFile = 'data/raw/runs.json';
const runs = fs.existsSync(runsFile) ? readJson(runsFile) : {};
const changed = [];
for (const [lang, name] of Object.entries(FILES)) {
  const r = await api(`/runs?language=${lang}&weeks=${lang === 'ko' ? 4 : 26}`);
  if (!r) process.exit(4);
  await sleep(PAUSE);
  const before = lastWeek(runs[lang]), now = lastWeek(r.runs), file = `data/raw/${name}`;
  if (!force && now === before && fs.existsSync(file)) { console.log(`${lang}: ${now} 주 그대로`); continue; }
  const index = await api(`/categories?language=${lang}`);
  if (!index) process.exit(4);
  if (!index.categories?.length) throw new Error(`${lang}: 품목 순위가 비어 있어 저장하지 않음`);
  save(file, index); runs[lang] = r.runs; save(runsFile, runs); changed.push(lang);
  console.log(`${lang}: ${before ?? '처음'} → ${now} 주 품목 ${index.categories.length}개`);
  await sleep(PAUSE);
}
// 순위가 그대로여도 전에 한도 때문에 못 받은 답변이 있으면 이어서 받는다.
const { status } = spawnSync(process.execPath, ['scripts/collect.mjs', '--max', max], { stdio: 'inherit' });
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed.length > 0}\n`);
process.exit(status ?? 1);
