import { t } from '../lib/copy.js';
export const GET = () => new Response(JSON.stringify({
  id: '/', name: t('site.name'), short_name: t('site.short'), description: t('app.description'),
  lang: 'ko', start_url: '/', scope: '/', display: 'standalone', background_color: '#FFFFFF', theme_color: '#FFFFFF',
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}), { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' } });
