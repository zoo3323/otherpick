// 진열대 찾기에 쓰는 추천 목록을 만든다: shelf-data/jp.json, shelf-data/us.json
// 1~3위만이 아니라 답변에 두 번 넘게 나온 제품을 모두 담는다. 서버만 읽고, 사이트나 저장소에는 싣지 않는다.
// 사용: node scripts/build-shelf.mjs
import fs from 'node:fs';
import { COUNTRIES, normalizeName, pickLatest, readInputs, validResponses, lookupByName } from './build-data.mjs';
import { keyWords, norm, prepare, words } from '../src/lib/shelf-match.js';
const at = (f) => new URL(`../${f}`, import.meta.url), json = (f, or) => (fs.existsSync(at(f)) ? JSON.parse(fs.readFileSync(at(f), 'utf8')) : or);
const MIN = 2;
// 다른 제품에도 흔히 적혀 있는 말. 이 말만 읽고 "이름은 같은데 다른 종류"라고 하지 않는다.
const PLAIN_WORDS = new Set(['CRYSTAL', 'SECRET', 'PATTERN', 'METHOD', 'DAWN', 'CASCADE', 'PATCHWORK', 'BRASS', 'VIVA', 'REEL', 'PANDEMIC', 'VANISH', 'BOUNTY', 'WALLABY', 'SYNERGY', 'MILLER', 'SUNNY', 'HYPER', 'ZERO', 'CLEAN', 'クリーン', 'LOOK', 'ルック', 'BOLD', 'MELT', 'メルト', 'MONKEY', 'モンキー', 'ZONE', 'MAXIM', 'ITO', 'BALANCING', 'バランシング', '極', '旬', '素材力', '素材を生かした', '無添加', '宇治抹茶', '北海道十勝', '北海道チーズ', '低温製法米', '新潟仕込み', '丹念仕込み', '日本酒の化粧水', 'オリジナルブレンド', '職人の珈琲', 'ホワイトデニッシュ', 'ほうれん草', 'おいしい水', 'おいしいハーブティー', '赤ちゃんのおやつ', 'はじめての', '栗りん', '日本地図パズル', '粒感しっかり', 'くるくるサウンド', 'ラク軽', 'プラチナロールオン', 'からだを想う', '富良野ホップ', '伊賀の天然水', 'チョコモナカ', '小形羊羹', '飲みごたえ', 'PREMIUM HIGHBALL', 'プレミアムハイボール', '焼酎ハイボール', '毛穴撫子', 'オウチdeエステ', 'カビトルデス', 'ヒツジのいらない枕', 'ファミマ・ザ', 'GEORGIA', 'ジョージア', 'WONDA', 'ワンダ', 'SAPPORO', 'サッポロ', '菊正宗', 'キクマサ', 'BOSS', 'ボス', 'KIRIN', 'キリン', 'ASAHI', 'アサヒ', 'SUNTORY', 'サントリー'].map(norm));
// 이름을 맞추는 표(content/{나라}/shelf-names.json)에는 추천 목록의 이름이 거의 다 들어 있어서 저장소에 싣지 않는다.
if (!fs.existsSync(at('content/jp/shelf-names.json'))) { console.warn('이름을 맞추는 표가 없어서 진열대 목록은 만들지 않았어요.'); process.exit(); }
fs.mkdirSync(at('shelf-data/'), { recursive: true });
for (const country of Object.keys(COUNTRIES)) {
  const { config, locals, results, names } = readInputs(country), rules = json(`content/${country}/shelf-names.json`, null), site = json(`src/data/${country}.json`), latest = pickLatest(results);
  const rows = [], bare = (s) => (country === 'us' && s.replace(/\s*\([^)]*\)/g, '').trim()) || s; // 영어 이름 뒤 괄호는 AI 가 붙인 설명이라 포장에 없다
  // 첫 낱말이 같은 추천 이름이 몇 개인지. 하나뿐이면 "Essentia Water"를 "essentia"만 읽어도 알아본다.
  const heads = new Map();
  for (const name of new Set(latest.flatMap((r) => validResponses(r)).flatMap((a) => (a.entities ?? []).map((e) => bare(e.name))))) { const k = keyWords(name); if (k[0]) heads.set(k[0], (heads.get(k[0]) ?? new Set()).add(k.join(' '))); }
  for (const item of config.items.filter((i) => locals[i.slug])) {
    const page = site.items.find((i) => i.slug === item.slug);
    const answers = latest.filter((r) => (r.question.categories ?? []).includes(item.key)).flatMap((r) => validResponses(r));
    const of = answers.length, ofAi = new Set(answers.map((a) => a.model_id)).size, found = new Map();
    for (const a of answers) for (const key of new Set((a.entities ?? []).map((e) => normalizeName(e.name)))) {
      if (!found.has(key)) found.set(key, { name: a.entities.find((e) => normalizeName(e.name) === key).name, n: 0, ai: new Set() });
      const f = found.get(key); f.n++; f.ai.add(a.model_id);
    }
    const all = [...found.values()].filter((f) => f.n >= MIN);
    for (const f of all) {
      const shown = page?.products.findIndex((p) => normalizeName(p.local) === normalizeName(f.name)) ?? -1, p = shown < 0 ? null : page.products[shown], own = lookupByName(names, [f.name]);
      if (own?.drop) continue;
      let rule = rules && lookupByName(rules, [f.name]);
      if (rules && !rule && country !== 'us') { console.warn(`이름 규칙 없음: ${f.name}`); continue; }
      if (rule?.kind === 'drop') continue;
      const auto = !rule; // 미국 목록은 추천이 많은 이름만 손으로 정리했다. 나머지는 낱말로 맞춘다.
      if (auto) {
        // 영어 이름: 낱말로 맞춘다. 한 낱말뿐이고 그 말로 시작하는 다른 제품이 있으면 브랜드로 본다.
        // "CeraVe Moisturizing Cream"처럼 남는 낱말이 브랜드 하나면 물건 종류까지 모두 맞아야 한다.
        const name = bare(f.name), core = keyWords(name), only = core.length === 1 && core[0].length >= 5 && heads.get(core[0]).size === 1, key = core.length > 1 || only ? core : words(name).filter((w) => w !== 'THE'), alone = key.length === 1, family = alone && all.some((o) => o !== f && keyWords(o.name)[0] === key[0]);
        rule = { ko: own?.ko ?? null, kind: own?.kind === 'brand' || family ? 'brand' : 'product', must: key.map((k) => [k]), not: [] };
        if (norm(key.join('')).length < 3) continue;
      }
      rows.push({ item: item.slug, local: bare(p?.local ?? f.name), ko: p?.ko ?? rule.ko ?? null, kind: rule.kind, must: rule.must, not: rule.not ?? [], ...(auto ? { loose: true } : {}), n: f.n, of, ai: f.ai.size, ofAi, rank: p?.rank ?? null, page: p?.page ?? null });
    }
  }
  // lead: 첫 묶음이 제품 이름이라, 종류까지 맞지 않아도 "이름은 같은데 다른 종류"라고 말할 수 있는 줄.
  // 제조사 이름은 여러 품목에 나오거나 브랜드 줄이 따로 있어서 뺀다.
  const head = (r) => r.must[0].map(norm), where = new Map(), makers = new Set(rows.filter((r) => r.kind === 'brand').flatMap(head));
  for (const r of rows) for (const h of head(r)) where.set(h, (where.get(h) ?? new Set()).add(r.item));
  for (const r of rows) if (!r.loose && r.kind !== 'brand' && head(r).every((h) => where.get(h).size === 1 && !makers.has(h) && !PLAIN_WORDS.has(h))) r.lead = true;
  // AI 픽 숫자: 그 품목에서 답변에 가장 많이 나온 제품을 100으로 놓은 값. 제품 성능도 아니고 GenRank 순위도 아니다.
  // 브랜드만 추천받은 줄에는 값을 주지 않는다. 사진 속 그 제품을 추천한 것이 아니기 때문이다.
  const most = new Map();
  for (const r of rows) if (r.kind !== 'brand') most.set(r.item, Math.max(most.get(r.item) ?? 0, r.n));
  for (const r of rows) r.power = r.kind === 'brand' ? null : Math.round(r.n / most.get(r.item) * 100);
  fs.writeFileSync(at(`shelf-data/${country}.json`), JSON.stringify(rows.map(prepare)));
  const kinds = Object.groupBy(rows, (r) => r.kind);
  console.log(`[${country}] 진열대 목록 ${rows.length}개, 품목 ${new Set(rows.map((r) => r.item)).size}개, ` + Object.entries(kinds).map(([k, v]) => `${k} ${v.length}`).join(', '));
}
