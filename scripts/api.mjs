// GenRank API 호출. 키는 환경변수 GENRANK_API_KEY 나 .env 에서만 읽고 절대 출력하지 않는다.
import fs from 'node:fs';
export const ROOT = decodeURIComponent(new URL('..', import.meta.url).pathname);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
export const PAUSE = Number(process.env.GENRANK_PAUSE ?? 2100); // 분당 30번 한도
export const quota = { left: null, month: null };

function readKey() {
  if (process.env.GENRANK_API_KEY) return process.env.GENRANK_API_KEY;
  if (!fs.existsSync(`${ROOT}.env`)) return null;
  return fs.readFileSync(`${ROOT}.env`, 'utf8').split('\n').filter((l) => l.includes('='))
    .map((l) => l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')).find((v) => v.startsWith('grk_')) ?? null;
}
const KEY = readKey();
if (!KEY) { console.error('API 키가 없습니다. .env 에 GENRANK_API_KEY=... 를 적어 주세요. 키 받는 곳: https://www.genrank.com/api-key'); process.exit(2); }

/** 한도를 다 쓰면 null, 키 문제면 바로 끝낸다. 그 밖의 오류는 네 번까지 다시 해 본다. */
export async function api(path, tries = 4) {
  for (let t = 1; ; t++) {
    let r;
    try { r = await fetch('https://www.genrank.com/api/v2' + path, { headers: { Authorization: 'Bearer ' + KEY }, signal: AbortSignal.timeout(60000) }); }
    catch (e) { if (t >= tries) throw e; await sleep(PAUSE * 2 * t); continue; }
    quota.left = Number(r.headers.get('x-quota-remaining') ?? quota.left);
    quota.month = Number(r.headers.get('x-quota-month-remaining') ?? quota.month);
    const j = await r.json().catch(() => ({}));
    if (r.ok) return j;
    if (j.code === 'QUOTA_EXCEEDED') { console.log('한도 소진: 여기서 멈춤. 남은 하루 한도', quota.left); return null; }
    if (r.status === 401 || r.status === 403) { console.error('키 문제', r.status, j.code); process.exit(3); }
    if (t >= tries) throw new Error(`${r.status} ${j.code || ''}`);
    await sleep(Math.max(PAUSE, Number(r.headers.get('retry-after') || 0) * 1000));
  }
}
/** GET /runs 응답에서 측정이 끝난 마지막 주. */
export const lastWeek = (runs = []) => runs.filter((r) => r.status === 'completed' && (r.scope ?? 'national') === 'national').map((r) => r.week_start).sort().at(-1) ?? null;
