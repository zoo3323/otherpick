// 사진 읽기에 드는 사용량. Cloudflare Workers AI 는 하루 10,000단위까지 무료이고, 넘으면 1,000단위에 $0.011 이 나간다.
// 2026-12-23: 한 칸을 12단위로 어림해 세다가 실제 사용량의 절반만 세어 무료 범위를 넘긴 적이 있다. 그래서 부르기 전에는 가장 비싼 값으로 잡고, 답이 오면 실제 값으로 고친다.
export const FREE = 10_000, DAY = 6000; // 같은 계정의 다른 프로젝트가 쓸 몫을 남긴다
const IN = 9091 / 1e6, OUT = 27273 / 1e6; // gemma-4-26b-a4b-it 의 토큰당 단위(요금표 2026-12-14)
export const WORST = { tile: 40, close: 25 };
/** 하루 한도. 내 컴퓨터에서 시험한 양은 배포한 곳의 표에 안 잡히므로 .dev.vars 의 DAY 로 더 낮춘다. 높일 수는 없다. */
export const dayOf = (less) => Math.min(Number(less) > 0 ? Number(less) : DAY, DAY);
/** 답에 적힌 토큰 수로 실제 단위를 셈한다. 토큰 수가 없으면 가장 비싼 값 그대로 둔다. */
export function unitsOf(usage, worst) {
  const a = Number(usage?.prompt_tokens), b = Number(usage?.completion_tokens);
  return a > 0 && b >= 0 ? Math.ceil(a * IN + b * OUT) : worst;
}
