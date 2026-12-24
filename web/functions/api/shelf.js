// 진열대 사진 한 조각을 받아 제품 이름을 읽고, AI 추천 목록에 있는 것만 돌려준다.
// 사진은 읽는 데만 쓰고 어디에도 저장하지 않는다. 추천 목록 전체는 밖으로 내보내지 않는다.
import jp from '../../shelf-data/jp.json';
import us from '../../shelf-data/us.json';
import { matchText } from '../../src/lib/shelf-match.js';
import { WORST, dayOf, unitsOf } from '../../src/lib/shelf-cost.js';
import { MODEL, prompt, closePrompt, parseRead, parseClose, answerText } from '../../src/lib/shelf-read.js';

const CATALOG = { jp, us };
const MAX = 700_000; // 글자로 바꾼 사진 한 조각의 크기 한도
// 이 계정은 하루 무료 사용량을 넘으면 돈이 나간다. 그 전에 스스로 멈춘다(shelf-cost.js). 한도는 한국 시간 오전 9시에 새로 시작한다.
const LIMIT = 160, WINDOW = 600; // 한 곳에서 10분에 받을 조각 수. 넓은 사진 한 장이 30~40조각이다. 개발할 때만 .dev.vars 의 LIMIT 로 바꾼다.
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const add = async (db, name, day, n) => (await db.prepare('INSERT INTO used (name, day, n) VALUES (?1, ?2, ?3) ON CONFLICT (name) DO UPDATE SET n = n + excluded.n RETURNING n').bind(name, day, n).first()).n;
/** 부르기 전에 사용량을 먼저 센다. 셀 수 없으면 부르지 않는다. 돌려주는 것: 막는 까닭 또는 null */
async function fence(request, { DB: db, LIMIT: own, DAY: less }, cost) {
  const day = new Date().toISOString().slice(0, 10), slot = Math.floor(Date.now() / 1000 / WINDOW);
  const mixed = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${request.headers.get('CF-Connecting-IP')}/${slot}`));
  const who = [...new Uint8Array(mixed)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
  const mine = await add(db, `who:${who}`, day, 1);
  if (mine > (Number(own) || LIMIT)) return 'many';
  if (mine === 1) await db.prepare('DELETE FROM used WHERE day < ?1').bind(day).run();
  return (await add(db, `all:${day}`, day, cost)) > dayOf(less) ? 'spent' : null;
}
const card = ({ c, tier }) => ({ tier, item: c.item, local: c.local, ko: c.ko, kind: c.kind, n: c.n, of: c.of, ai: c.ai, ofAi: c.ofAi, rank: c.rank, power: c.power, page: c.page });

export async function onRequestPost({ request, env }) {
  const url = new URL(request.url), country = url.searchParams.get('in'), close = url.searchParams.has('close');
  if (request.headers.get('Origin') !== url.origin) return reply({ error: 'origin' }, 403);
  if (!CATALOG[country]) return reply({ error: 'country' }, 400);
  if (env.AI_ON !== '1' || !env.GATE) return reply({ error: 'off' }, 503); // 돈이 나갈 수 있는 호출이라 스위치와 달러 상한(GATE)이 둘 다 있을 때만 부른다
  if (Number(request.headers.get('Content-Length')) > MAX) return reply({ error: 'size' }, 413);
  const image = await request.text();
  if (image.length > MAX) return reply({ error: 'size' }, 413);
  if (!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image)) return reply({ error: 'image' }, 400);
  const worst = close ? WORST.close : WORST.tile, day = new Date().toISOString().slice(0, 10);
  const stop = await fence(request, env, worst).catch(() => 'model');
  if (stop) return reply({ error: stop }, stop === 'model' ? 503 : 429);
  let answer;
  try {
    answer = await env.AI.run(MODEL, {
      messages: [{ role: 'user', content: [{ type: 'text', text: close ? closePrompt : prompt(country) }, { type: 'image_url', image_url: { url: image } }] }],
      max_tokens: close ? 70 : 520, temperature: 0, chat_template_kwargs: { enable_thinking: false },
    }, { gateway: { id: env.GATE, collectLog: false, skipCache: true } }); // 상한이 걸린 길로만 보내고, 사진과 답은 기록하지 않는다
  } catch (e) {
    // 4006: 무료 요금제에서 하루 사용량을 다 썼을 때, 2045: AI Gateway 에 걸어 둔 달러 상한에 닿았을 때 오는 오류.
    const spent = /4006|2045|spend limit|daily free allocation|neurons/i.test(String(e?.message));
    return reply({ error: spent ? 'spent' : 'model' }, spent ? 429 : 502);
  }
  const spare = unitsOf(answer?.usage, worst) - worst; // 넉넉히 잡아 둔 것을 실제 값으로 고친다. 못 고치면 많이 센 채로 둔다.
  if (spare) await add(env.DB, `all:${day}`, day, spare).catch(() => {});
  if (close) { const text = parseClose(answerText(answer)); return reply({ text, match: text ? matchText(text, CATALOG[country]).map(card) : [] }); }
  return reply({ reads: parseRead(answerText(answer)).map(({ text, box }) => ({ text, box, match: matchText(text, CATALOG[country]).map(card) })) });
}
export const onRequest = () => reply({ error: 'method' }, 405);
