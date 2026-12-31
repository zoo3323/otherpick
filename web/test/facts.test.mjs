// README 와 화면에 적은 숫자가 세어 둔 값과 같은지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { koreanAbroad, overlap } from '../scripts/count-answers.mjs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), facts = JSON.parse(read('content/jp/answer-facts.json')), readme = read('../README.md'), details = read('../docs/details.md');
test('읽고 확인한 답은 겹치지 않고 README 숫자와 같다', () => {
  for (const kind of ['color', 'place']) assert.equal(new Set(facts[kind].map((f) => `${f.q} ${f.ai}`)).size, facts[kind].length);
  assert.match(readme, new RegExp(`답 ${facts.answers}편\\(질문 ${facts.questions}개, AI 6개\\) 중 포장 색을 알려준 답은 \\*\\*${facts.color.length}편\\*\\*`));
  assert.match(readme, new RegExp(`매장 안 어디에 있는지 알려준 답은 \\*\\*${facts.place.length}편\\*\\*`));
});
test('한국어 1~3위와 일본어 1~3위가 겹치는 수가 README 와 같다', () => {
  const o = overlap('jp');
  assert.match(details, new RegExp(`\\*\\*${o.same.length}개\\*\\* \\(브랜드까지 넓혀도 ${o.near}개\\)`));
  assert.match(readme, new RegExp(`한국어로 물은 3위 안 ${o.asked}개 중 일본어 3위 안에도 있는 같은 제품은 \\*\\*${o.same.length}개\\*\\*`));
});
test('현지어 1~3위에 든 한국 제품 수가 README 와 같다', () => {
  const kr = koreanAbroad(), top = kr.find((k) => k.country === 'jp' && k.rank === 1);
  assert.deepEqual([top.ko.split(' ')[0], top.item, top.away], ['티르티르', '쿠션·베이스', true]);
  assert.match(readme, new RegExp(`현지어 3위 안에 든 한국 제품 ${kr.length}개 중 \\*\\*${kr.filter((k) => k.away).length}개\\*\\*`));
});
test('README 는 앞부분만 읽어도 다 보이게 5,000자를 넘지 않는다', () => assert.ok(readme.length <= 5000, `${readme.length}자`));
