// 배포한 곳의 사진 읽기를 조금만 불러 본다. 진짜 AI 를 부르므로 하루 무료 사용량을 쓴다.
// 쓰는 법: node scripts/try-live.mjs https://preview.otherpick.pages.dev 12   (주소, 부를 조각 수. 24개까지)
import sharp from 'sharp';
import { tilesOf } from '../src/lib/shelf-merge.js';
const [base, many = '12'] = process.argv.slice(2), n = Math.min(24, Number(many) || 12);
const photo = sharp(new URL('../src/assets/samples/wide.jpg', import.meta.url).pathname.replace(/%[0-9A-F]{2}(%[0-9A-F]{2})*/gi, decodeURIComponent));
const { width: W, height: H } = await photo.metadata(), tiles = tilesOf(W, H);
const pick = Array.from({ length: Math.min(n, tiles.length) }, (_, i) => tiles[Math.floor(i * tiles.length / Math.min(n, tiles.length))]); // 사진 전체에서 고르게
const said = {}, found = new Map(), took = [];
for (const t of pick) {
  const [left, top, width, height] = [t.x, t.y, t.w, t.h].map(Math.round);
  const jpg = await photo.clone().extract({ left, top, width: Math.min(width, W - left), height: Math.min(height, H - top) }).resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  const at = Date.now(), r = await fetch(`${base}/api/shelf?in=jp`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'text/plain' }, body: `data:image/jpeg;base64,${jpg.toString('base64')}` });
  const body = await r.json().catch(() => ({ error: `응답 ${r.status}` })), key = body.error ?? '읽음'; took.push(Date.now() - at); said[key] = (said[key] ?? 0) + 1;
  for (const x of body.reads ?? []) for (const m of x.match.slice(0, 1)) found.set(m.ko ?? m.local, m.power);
  if (body.error) break; // 하나라도 막히면 더 부르지 않는다
}
console.log(`사진 한 장은 ${tiles.length}조각. 이번에 ${took.length}조각 보냄.`, said, `가운데 걸린 시간 ${took.sort((a, b) => a - b)[took.length >> 1]}ms`);
console.log('맞춘 제품:', [...found].map(([k, v]) => `${k} ${v}`).join(', ') || '없음');
