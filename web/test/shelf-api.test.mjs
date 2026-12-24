// 사진 읽기 주소가 돈이 나갈 호출을 막는지, 가짜 AI 와 가짜 표로 본다. 비공개 목록 없이도 돈다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({
  resolve: (name, ctx, next) => (/shelf-data\/(jp|us)\.json$/.test(name) ? { url: 'fake:catalog', format: 'module', shortCircuit: true } : next(name, ctx)),
  load: (url, ctx, next) => (url === 'fake:catalog' ? { format: 'module', source: 'export default {}', shortCircuit: true } : next(url, ctx)),
});
const { onRequestPost } = await import('../functions/api/shelf.js');
const { DAY, WORST } = await import('../src/lib/shelf-cost.js');

function world(vars = {}, run = async () => ({ usage: { prompt_tokens: 1000, completion_tokens: 100 }, choices: [{ message: { content: '' } }] })) {
  const rows = new Map(), calls = [];
  const DB = { prepare: (sql) => ({ bind: (name, day, n) => ({ first: async () => { rows.set(name, (rows.get(name) ?? 0) + n); return { n: rows.get(name) }; }, run: async () => {} }) }) };
  const env = { AI_ON: '1', GATE: 'g', LIMIT: '100000', DB, AI: { run: async (...a) => { calls.push(a); return run(...a); } }, ...vars };
  const send = async () => { const r = await onRequestPost({ env, request: new Request('https://a.test/api/shelf?in=jp', { method: 'POST', headers: { Origin: 'https://a.test', 'CF-Connecting-IP': '1' }, body: 'data:image/jpeg;base64,/9j/AAAA' }) }); return { status: r.status, body: await r.json() }; };
  const used = () => [...rows].find(([k]) => k.startsWith('all:'))?.[1] ?? 0;
  return { send, calls, used };
}
test('스위치나 달러 상한 가운데 하나라도 없으면 AI 를 부르지 않는다', async () => {
  for (const vars of [{ AI_ON: '0' }, { AI_ON: undefined }, { GATE: '' }, { GATE: undefined }]) {
    const w = world(vars); assert.deepEqual(await w.send(), { status: 503, body: { error: 'off' } }); assert.equal(w.calls.length, 0);
  }
});
test('사용량을 셀 수 없으면 AI 를 부르지 않는다', async () => {
  const w = world({ DB: undefined }); assert.equal((await w.send()).status, 503); assert.equal(w.calls.length, 0);
});
test('상한이 걸린 길로만 보내고 기록하지 않는다', async () => {
  const w = world(); assert.equal((await w.send()).status, 200);
  assert.deepEqual(w.calls[0][2], { gateway: { id: 'g', collectLog: false, skipCache: true } });
});
test('한꺼번에 몰려도 하루 한도를 넘겨 부르지 않는다', async () => {
  const w = world({}, async () => ({})); // 토큰 수가 안 오면 가장 비싼 값으로 센다
  const all = await Promise.all(Array.from({ length: 400 }, w.send));
  assert.equal(w.calls.length, DAY / WORST.tile); assert.ok(all.some((r) => r.status === 429 && r.body.error === 'spent'));
});
test('시험용 한도는 낮출 수만 있다', async () => {
  const low = world({ DAY: '80' }, async () => ({})); for (let i = 0; i < 5; i += 1) await low.send(); assert.equal(low.calls.length, 2);
  const high = world({ DAY: '999999' }, async () => ({})); await Promise.all(Array.from({ length: 400 }, high.send)); assert.equal(high.calls.length, DAY / WORST.tile);
});
test('달러 상한에 닿은 오류는 오늘 다 썼다고 알린다', async () => {
  const w = world({}, async () => { throw new Error('2045: Spend limit exceeded'); }); assert.deepEqual(await w.send(), { status: 429, body: { error: 'spent' } });
});
test('답이 오면 실제 쓴 양으로 고쳐 센다', async () => {
  const w = world(); await w.send(); assert.equal(w.used(), 12);
});
