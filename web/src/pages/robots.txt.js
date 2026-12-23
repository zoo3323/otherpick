import { buildRobots } from '../lib/seo.js';

export const GET = ({ site, url }) =>
  new Response(buildRobots(site ?? url), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
