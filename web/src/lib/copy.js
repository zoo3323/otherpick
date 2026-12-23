// 화면에 나오는 한국어 문구는 모두 content/copy.json 과 content/copy-ui.json 에 있다. 고칠 때는 그 두 파일만 고친다.
import copy from '../../content/copy.json' with { type: 'json' };
import ui from '../../content/copy-ui.json' with { type: 'json' };
import { filler } from './fill.js';
export const t = filler({ ...copy, ...ui });
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** **굵게** 와 [GenRank.com] 링크를 HTML로 바꾼다. */
export const rich = (key, vars) => escape(t(key, vars))
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace('[GenRank.com]', '<a href="https://www.genrank.com" rel="noopener">GenRank.com</a>');
