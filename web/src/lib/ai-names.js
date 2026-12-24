// AI 이름에서 표시 그림과 짧은 이름을 찾는다.
const ICONS = [[/^claude/i, 'claude'], [/^gpt|chatgpt/i, 'gpt'], [/^gemini/i, 'gemini'], [/^google/i, 'google'], [/copilot/i, 'copilot'], [/^yahoo/i, 'yahoo']];
export const iconOf = (ai) => ICONS.find(([rule]) => rule.test(ai))?.[1] ?? null;
/** 'GPT-6 Luna' 는 ['GPT', '6 Luna'], 'Google AI Overviews' 는 ['Overviews', 'Google AI'] */
export function shortOf(ai) {
  const g = ai.match(/^Google AI (.+)$/); if (g) return [g[1] === 'Mode' ? 'AI Mode' : g[1], g[1] === 'Mode' ? 'Google' : 'Google AI'];
  const m = ai.match(/^([A-Za-z]+)[- ](.+)$/); return m ? [m[1], m[2]] : [ai, ''];
}
