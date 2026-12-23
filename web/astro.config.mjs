import { defineConfig } from 'astro/config';
// 대표 주소, 공유 그림, sitemap 에 들어가는 배포 주소. 다른 곳에 올릴 때는 SITE_URL 환경변수로 바꾼다.
export default defineConfig({
  site: process.env.SITE_URL || 'https://otherpick.pages.dev',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'auto' },
  devToolbar: { enabled: false },
});
