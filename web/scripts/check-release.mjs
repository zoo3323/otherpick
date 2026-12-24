// 공개할 결과물이 맞는지 확인한다. 실행: SITE_URL=https://배포주소 npm run release
// 주소가 빠졌거나, 검색을 막는 표시나 API 키가 섞여 있으면 멈춘다.
import { readFile, readdir } from 'node:fs/promises';
const site = process.env.SITE_URL, stop = (why) => { console.error('배포를 멈췄어요: ' + why); process.exit(1); };
if (!/^https:\/\/[^/]+$/.test(site ?? '')) stop('SITE_URL 에 https:// 로 시작하고 / 로 끝나지 않는 배포 주소를 넣어 주세요.');
const dist = new URL('../dist/', import.meta.url), files = await readdir(dist, { recursive: true });
let pages = 0;
for (const file of files) {
  if (!/\.(html|js|css|txt|xml|webmanifest)$/.test(file)) continue;
  const text = await readFile(new URL(file.split('/').map(encodeURIComponent).join('/'), dist), 'utf8');
  if (/grk_[A-Za-z0-9_-]{8,}/.test(text)) stop(`${file} 에 API 키로 보이는 글자가 있어요.`);
  if (/localhost|127\.0\.0\.1/.test(text)) stop(`${file} 에 내 컴퓨터 주소가 남아 있어요.`);
  if (!file.endsWith('.html')) continue;
  const hidden = /name="robots" content="noindex"/.test(text), may = /^(list\/|404)/.test(file);
  if (hidden !== may) stop(`${file} 의 검색 허용 표시가 달라요.`);
  if (!hidden && !text.includes(`<link rel="canonical" href="${site}/`)) stop(`${file} 의 대표 주소가 ${site} 가 아니에요.`);
  const image = text.match(/property="og:image" content="([^"]+)"/)?.[1];
  if (!image?.startsWith(site) || !files.includes(new URL(image).pathname.slice(1))) stop(`${file} 의 공유 그림이 없어요: ${image}`);
  pages++;
}
// 진열대 찾기에 쓰는 추천 목록 전체가 밖으로 나가지 않는지 본다. 서버 함수만 읽어야 한다.
if (files.some((f) => /shelf-data/.test(f))) stop('추천 목록 전체(shelf-data)가 dist/ 에 들어 있어요.');
if (!(await readFile(new URL('robots.txt', dist), 'utf8')).includes('Allow: /')) stop('robots.txt 가 검색을 막고 있어요.');
console.log(`${pages}쪽 확인했어요. dist/ 를 올려도 돼요.`);
