import { books } from '../lib/site.js';
import { buildSitemap } from '../lib/seo.js';

export const GET = ({ site, url }) =>
  new Response(buildSitemap(Object.values(books), site ?? url), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
