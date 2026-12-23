// 브라우저에서 쓰는 문구만. 화면 문구 전체는 copy.js 에 있다.
import ui from '../../content/copy-ui.json' with { type: 'json' };
import { filler } from './fill.js';
export const t = filler(ui);
