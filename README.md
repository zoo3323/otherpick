# AI 추천 스캐너

진열대를 비추면 AI가 추천한 제품만 색이 남고 이름과 숫자가 뜹니다. 일본이나 미국 매장에서 장을 보는 한국인이 진열대 앞에서 엽니다. 추천 제품이 없으면 직원에게 보여줄 현지어 이름을 화면 가득 띄웁니다.

- 바로 써 보기: https://otherpick.pages.dev
- 시연 영상: https://www.youtube.com/watch?v=4xGp5hkQusc
- 출처: [GenRank.com](https://www.genrank.com). 일본 45개, 미국 41개 품목 (2026년 12월판)
- GenRank.com 개발·영상 공모전 2027 개발 트랙 0403. 처음 이름은 "같은 물건 다른 추천"

## 데이터에서 찾은 것

AI 답 원문을 세어 알게 된 것입니다. 모두 GenRank.com 2026년 11월 29일 주 측정입니다.

| 세어 본 것 | 결과 |
|---|---|
| 일본어로 물은 답 882편(질문 158개, AI 6개) 중 포장 색을 알려준 답 | **9편** |
| 같은 882편 중 매장 안 어디에 있는지 알려준 답 | **6편** |
| 한국어로 물은 1~3위 123개 중 일본어 1~3위에도 있는 같은 제품 | **3개** (브랜드까지 넓혀도 12개) |
| 같은 AI에 같은 질문을 세 언어로 물은 111번 중 첫 추천 브랜드가 모두 다른 것 | **77번** |

AI는 무엇을 살지는 말해도 진열대에서 어떻게 알아보는지는 거의 말하지 않습니다. 그래서 그 나라 말로 물은 추천을 진열대 위에 바로 표시합니다. 포장 색을 말한 답의 예는 [진](https://www.genrank.com/ja-jp/q/gins-ja)의 "파란 병"입니다. [세는 코드](web/scripts/count-answers.mjs), [찾은 답 목록](web/content/jp/answer-facts.json)(낱말로 뽑고 Claude가 읽어 골랐습니다).

## 진열대를 비추면

1. 포장에 적힌 이름을 읽어 추천 목록(일본 959개, 미국 3,110개)과 맞춥니다. 두 번 읽어 같은 제품일 때만 인정합니다. 눈앞에 있는 것만 골라 주므로 매장마다 결과가 다릅니다.
2. 주변은 흑백이 되고 추천 제품만 색이 남습니다. 휴대폰을 움직여도 이름표가 제품을 따라갑니다.
3. 직원이 "없습니다"를 누르면 쓰임이 같은 다음 제품이 뜹니다.

## 다시 여는 까닭

- 살 것을 담아 두고 매장에서 하나씩 지웁니다. 담은 뒤 순위가 바뀌면 "담을 때 1위, 지금 3위"처럼 알려 줍니다.
- 순위는 매주 다시 측정됩니다. 12월 20일 주에는 품목 41개 중 8개의 한국어 1위가 [지난주와 달라졌습니다](https://otherpick.pages.dev/diff/).
- 한 번 연 화면은 인터넷이 안 되는 매장에서도 열립니다.

## 주소와 출처 링크

883쪽을 미리 만든 HTML로 올립니다. 쪽마다 제목, 설명, 공유 그림이 다릅니다. 순위, 제품, 질문 바로 옆에 그것이 나온 GenRank.com 페이지 링크와 측정 주를 적습니다.

| 이 사이트 | 바로 옆의 GenRank.com 링크 |
|---|---|
| 품목 [`/jp/beer/`](https://otherpick.pages.dev/jp/beer/) | [ja-jp/c/products-food-beer](https://www.genrank.com/ja-jp/c/products-food-beer) |
| 질문 [`/jp/q/gins-ja/`](https://otherpick.pages.dev/jp/q/gins-ja/) | [ja-jp/q/gins-ja](https://www.genrank.com/ja-jp/q/gins-ja) |

## 화면

<p><img src="docs/phone-home.webp" width="190" alt="첫 화면"> <img src="docs/phone-scan.webp" width="190" alt="진열대를 잰 화면"> <img src="docs/phone-result.webp" width="190" alt="결과"> <img src="docs/phone-show.webp" width="190" alt="직원에게 보여주는 화면"> <img src="docs/phone-ai.webp" width="190" alt="언어별 답"></p>

- 모양은 철도 노선도와 역 안내판에서 가져왔습니다. 품목 묶음 다섯 개마다 노선 색이 하나씩 있고, 노란색(`#FFD21F`)은 가장 중요한 버튼과 숫자가 가장 높은 제품에 씁니다.
- 매장에서 한 손으로 보는 휴대폰 화면이 기본이고, 어느 화면도 아래로 스크롤하지 않습니다. 폭 700px, 960px, 1100px부터 넓은 배치로 바뀝니다.
- 일본어는 멀리서도 읽기 쉬운 BIZ UDPGothic, 영어는 도로 표지판 글꼴에서 나온 Overpass입니다.
- 크기 아홉 가지(360x640, 390x664, 390x844, 768x1024, 1024x768, 1366x650, 1440x790, 1440x900, 1920x1080)에서 글자가 잘리거나 겹치지 않는지 크롬으로 확인했습니다.

휴대폰 규칙은 [`global.css`](web/src/styles/global.css)에 있습니다.

```css
body { min-height: 100dvh; }                                                  /* 주소창이 접혀도 꼭 맞게 */
.show-card { padding: max(1.25rem, env(safe-area-inset-top)) var(--pad) 0; }  /* 카메라 구멍을 피해서 */
.huge { font-size: clamp(1.75rem, min(calc(96cqi / var(--len)), calc(66cqi / var(--area))), 4.25rem); }  /* 긴 이름도 안 잘리게 */
@media (max-height: 500px) and (min-width: 560px) { … }                       /* 옆으로 눕힌 휴대폰 */
```

## 화면에서 알리는 오류

| 언제 | 화면 문구 |
|---|---|
| 검색 결과가 없음 | 없는 이름입니다. |
| 사진에 추천 제품이 없음 | AI가 추천한 제품 없음 |
| 응답이 느림 | 인터넷이 느려 전에 저장한 화면을 표시합니다. |
| 인터넷이 끊김 | 인터넷 끊김. 열어 본 화면은 계속 볼 수 있습니다. |
| GenRank.com API 오류 | 새 순위를 받지 못해 전에 받은 순위를 표시합니다. |

```js
// web/src/scripts/app.js
const text = !navigator.onLine ? t('net.offline') : stale ? t(`net.${stale === 'offline' ? 'slow' : stale}`) : failed !== null ? t('net.failed', { day: failed }) : old ? t('net.old') : '';
```

## 쓴 GenRank.com API

`https://www.genrank.com/api/v2`의 `/runs`, `/categories`, `/categories/{key}/history`, `/categories/{key}/questions`, `/questions/results`, `/questions/{slug}/results`를 씁니다. 부르는 코드는 [`genrank-api.js`](web/src/lib/genrank-api.js) 한 파일입니다. 응답을 저장해 두고, [`refresh.mjs`](scripts/refresh.mjs)가 새 주일 때만 다시 받습니다.

```js
if (!force && now === before && fs.existsSync(file)) { console.log(`${lang}: ${now} 주 그대로`); continue; }
const index = await genrank.categories(lang);
```

## 실행

Node 24 이상. API 키 없이 됩니다.

```bash
cd web && npm ci
npm run build && npm run preview    # http://localhost:4321
npm test
```

데이터를 새로 받으려면 `.env`에 `GENRANK_API_KEY=받은_키`를 적고 `node scripts/refresh.mjs`를 실행합니다.

## 더 읽을 것

재는 방법과 한계, AI 픽 숫자, 다른 기능, 오류 처리, API 응답과 화면 값의 짝, 자동 갱신, 만든 방법, 사진과 글꼴 이용 조건은 [`docs/details.md`](docs/details.md)에 있습니다. 위 그림의 진열대 사진은 General Eccentric, CC BY-SA 2.0입니다. 판매 순위나 현지인 설문이 아니라 AI가 답한 추천입니다.
