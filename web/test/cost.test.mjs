// 돈이 나가지 않게 막는 셈이 맞는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DAY, FREE, WORST, unitsOf } from '../src/lib/shelf-cost.js';

test('실제 토큰 수로 사용량을 세고, 모르면 가장 비싼 값으로 센다', () => {
  assert.equal(unitsOf({ prompt_tokens: 1000, completion_tokens: 500 }, WORST.tile), 23);
  assert.equal(unitsOf(undefined, WORST.tile), WORST.tile);
  assert.equal(unitsOf({ prompt_tokens: 0 }, WORST.close), WORST.close);
});
test('하루 한도는 무료 범위보다 넉넉히 작고, 실시간 읽기는 달러 상한이 있을 때만 켠다', () => {
  assert.ok(DAY <= FREE * 0.7);
  const set = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  assert.ok(/^AI_ON = "0"$/m.test(set) || /^GATE = "\w+"$/m.test(set));
});
