// 화면에 실제로 나오는 글자만 남겨 글꼴을 줄인다. 글이나 데이터가 바뀌면 다시 돌린다.
import subsetFont from 'subset-font';
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
async function texts(dir) {
  let out = '';
  for (const e of await readdir(join(root, dir), { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out += await texts(p);
    else if (/\.(astro|js|json|css)$/.test(e.name)) out += await readFile(join(root, p), 'utf8');
  }
  return out;
}
const all = (await texts('src')) + (await Promise.all(['items.config', 'names.ko', 'copy', 'copy-ui', ...['jp', 'us'].flatMap((c) => ['items', 'shelves', 'notes'].map((f) => `${c}/${f}`)), 'jp/shelf-names', 'us/shelf-names', 'shelf-samples'].map((f) => readFile(join(root, `content/${f}.json`), 'utf8').catch((e) => { if (f.endsWith('shelf-names')) return ''; throw e; })))).join('');
let ascii = ''; for (let i = 32; i < 127; i++) ascii += String.fromCharCode(i);
const chars = [...new Set(all + ascii)].filter((c) => c >= ' ');
// 영어 이름은 Overpass 로, 일본어 이름은 BIZ UDPGothic 으로 쓴다. é, ’ 처럼 상품 이름에 나오는 글자도 넣는다.
const latin = ascii + chars.filter((c) => /[\u00c0-\u00ff\u2018\u2019]/.test(c)).join('');
const jp = chars.filter((c) => !/[\uac00-\ud7a3]/.test(c)).join('');
const out = join(root, 'public/fonts');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const P = 'node_modules/pretendard/dist/public/static';
for (const [src, name, text, opts] of [
  [`${P}/Pretendard-Medium.otf`, 'pretendard-500', chars.join('')],
  [`${P}/Pretendard-ExtraBold.otf`, 'pretendard-800', chars.join('')],
  ['fonts-src/Overpass-wght.ttf', 'sign-en', latin, { variationAxes: { wght: 800 } }],
  ['fonts-src/BIZUDPGothic-Bold.ttf', 'sign-ja', jp],
]) {
  const buf = await subsetFont(await readFile(join(root, src)), text, { targetFormat: 'woff2', ...opts });
  await writeFile(join(out, `${name}.woff2`), buf);
  console.log(name, Math.round(buf.length / 1024) + 'KB', [...text].length + '자');
}
