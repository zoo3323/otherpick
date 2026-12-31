# AI 추천 스캐너

일본이나 미국 매장에서 진열대를 휴대폰으로 비추면 **AI가 추천한 제품만 색이 남고** 이름과 숫자가 뜨는 웹앱입니다. 찾는 제품이 없으면 직원에게 보여줄 현지어 이름을 화면 가득 띄웁니다.

GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작(0403)이고, 예선을 통과했습니다. ([작품 페이지](https://www.genrank.com/ko-kr/contest/works/dev/0403))

1인 개발 · 2026.12 ~ · 일본 45개, 미국 41개 품목 · 테스트 349개 · **[바로 써 보기](https://otherpick.pages.dev)**

## 시연 영상

https://github.com/user-attachments/assets/75e1643a-7922-4fef-8916-c1fc9f8570a1

[유튜브에서 보기](https://www.youtube.com/watch?v=4xGp5hkQusc) · 진열대는 실제 매장 사진이고, 결과는 미리 읽어 둔 예시입니다.

## 대회

[GenRank.com](https://www.genrank.com)은 AI 서비스 6곳에 매주 같은 질문을 하고, 답에 나온 브랜드를 세어 순위를 냅니다. 개발 트랙의 과제는 이 데이터를 API로 받아 앱, 서비스, 게임을 만드는 것입니다.

순위표를 다시 그린 대시보드가 아니라 "이 데이터로 이런 것도 되는구나" 싶은 작품을 뽑기 때문에, 순위를 보여 주는 대신 **순위가 필요한 자리에서 쓰이게 하는 것**이 핵심이었습니다.

## 아이디어와 구현

일본 편의점 냉장고 앞에서 무엇을 살지 모르는 한국인 여행자를 대상으로 잡았습니다. AI는 무엇을 살지는 말해도 진열대에서 어떻게 알아보는지는 거의 말하지 않습니다. 그래서 **추천을 글로 읽는 대신 진열대 위에 바로 표시하자**는 것이 아이디어입니다.

<p align="center"><img src="docs/diagram.jpg" width="820" alt="구조: GenRank.com API로 만든 추천 목록과 진열대 사진에서 읽은 이름을 맞춰, 추천 제품만 색으로 표시하고 직원에게 보여주기와 담아 두기로 이어진다"></p>

### 데이터에서 찾은 것

- 일본어로 물으면 쿠션·베이스 **1위가 한국 제품**(티르티르 쿠션)인데, 한국어로 물으면 3위 안에 없습니다. 현지어 3위 안에 든 한국 제품 6개 중 **4개**가 그렇습니다. ([출처 링크와 함께 보기](https://otherpick.pages.dev/diff/))
- 일본어로 물은 AI 답 882편(질문 158개, AI 6개) 중 포장 색을 알려준 답은 **9편**, 매장 안 어디에 있는지 알려준 답은 **6편**입니다. 9편에 적힌 말은 [진](https://www.genrank.com/ja-jp/q/gins-ja)의 "파란 병", [육수](https://www.genrank.com/ja-jp/q/food-condiments-best-dashi)의 "빨간 팩", 보관용기의 "흰 용기" 같은 것입니다.
- 한국어로 물은 3위 안 123개 중 일본어 3위 안에도 있는 같은 제품은 **3개**뿐이고, 같은 AI에 같은 질문을 세 언어로 물은 111번 중 **77번**은 첫 추천 브랜드가 모두 달랐습니다.

날짜를 따로 적지 않은 숫자는 모두 GenRank.com 2026년 11월 29일 주 측정입니다. ([세는 코드](web/scripts/count-answers.mjs), [찾은 답 목록](web/content/jp/answer-facts.json))

### 진열대를 비추면

- **이름 읽기**: 사진을 여러 칸으로 나눠 Gemma 4가 포장의 글자를 읽습니다. 모델은 글자만 읽고 맞추기는 코드가 합니다.
- **맞추기**: 추천 목록(일본 959개, 미국 3,110개)과 대조하고, 한 번 더 읽어 두 번 모두 같은 제품일 때만 인정합니다.
- **표시**: 주변은 흑백이 되고 추천 제품만 색이 남습니다. 휴대폰을 움직여도 이름표가 따라갑니다. 사진은 저장하지 않습니다.
- **출처**: 순위, 제품, 질문 옆에 그것이 나온 GenRank.com 페이지 링크와 측정 주를 적습니다. 맥주 순위 옆은 [ja-jp/c/products-food-beer](https://www.genrank.com/ja-jp/c/products-food-beer)입니다.

### 화면

<p><img src="docs/phone-home.webp" width="150" alt="첫 화면: 진열대와 측정 시작 버튼"> <img src="docs/phone-scan.webp" width="150" alt="추천 제품만 색이 남은 화면"> <img src="docs/phone-result.webp" width="150" alt="찾은 제품의 이름과 순위"> <img src="docs/phone-show.webp" width="150" alt="직원에게 보여주는 큰 일본어 이름"> <img src="docs/phone-ai.webp" width="150" alt="언어별 답 비교"></p>

- **모양**: 철도 노선도와 역 안내판에서 가져왔습니다. 품목 묶음 다섯 개마다 노선 색이 하나씩 있고, 노란색(`#FFD21F`)은 가장 중요한 버튼과 숫자가 가장 높은 제품에 씁니다. 이모지 아이콘은 없습니다.
- **글꼴**: 일본어는 멀리서도 읽기 쉬운 BIZ UDPGothic, 영어는 도로 표지판 글꼴에서 나온 Overpass입니다. 긴 이름은 폭에 맞춰 줄여 잘리지 않습니다.
- **휴대폰**: 매장에서 한 손으로 보는 화면이 기본입니다. 첫 화면, 품목, 질문, 진열대, 언어별 답을 포함한 일곱 화면이 360x640, 390x664, 390x844에서 스크롤 없이 한 화면에 들어옵니다. 주소창과 카메라 구멍을 피해 놓았습니다. ([확인한 아홉 크기](docs/details.md#화면), [`global.css`](web/src/styles/global.css))

### 화면에서 알리는 오류

| 언제 | 화면 문구 |
|---|---|
| 검색 결과가 없음 | 없는 이름입니다. |
| 사진에 추천 제품이 없음 | AI가 추천한 제품 없음 |
| 응답이 느림 | 인터넷이 느려 전에 저장한 화면을 표시합니다. |
| 인터넷이 끊김 | 인터넷 끊김. 열어 본 화면은 계속 볼 수 있습니다. |
| GenRank.com API 오류 | 새 순위를 받지 못해 전에 받은 순위를 표시합니다. |

```js
// web/src/scripts/home.js
else out.replaceChildren(say(t('search.none')));
// web/src/scripts/app.js
const text = !navigator.onLine ? t('net.offline') : stale ? t(`net.${stale === 'offline' ? 'slow' : stale}`) : failed !== null ? t('net.failed', { day: failed }) : old ? t('net.old') : '';
```

### 다시 여는 까닭

- 살 것을 담아 두고 매장에서 하나씩 지웁니다. 담은 뒤 순위가 바뀌면 "담을 때 1위, 지금 3위"처럼 [알려 줍니다](web/src/scripts/picked.js).
- 한국어 순위는 매주 새로 나옵니다. 12월 27일 주에는 품목 41개 중 5개의 1위가 지난주와 달라졌습니다.
- 직원이 "없습니다"를 누르면 쓰임이 같은 다음 제품이 뜨고, 한 번 연 화면은 인터넷 없이도 열립니다.

## 기술

Astro (미리 만든 HTML 880여 쪽), Cloudflare Pages, Workers AI (Gemma 4), D1, 서비스 워커, GenRank.com API v2

- 품목([`/jp/beer/`](https://otherpick.pages.dev/jp/beer/)), 제품, 질문([`/jp/q/gins-ja/`](https://otherpick.pages.dev/jp/q/gins-ja/))마다 주소가 따로 있고 쪽마다 제목, 설명, 공유 그림이 다릅니다.
- 쓴 GenRank.com API: `/runs`, `/categories`, `/categories/{key}/history`, `/categories/{key}/questions`, `/questions/results`, `/questions/{slug}/results`. [`genrank-api.js`](web/src/lib/genrank-api.js) 한 파일에서 부르고, 응답을 저장해 두었다가 [새 측정 주일 때만](scripts/refresh.mjs) 다시 받습니다.
- 기획과 확인은 직접 했고, 코드는 Claude로 작성했습니다.

```js
// scripts/refresh.mjs
if (!force && now === before && fs.existsSync(file)) { console.log(`${lang}: ${now} 주 그대로`); continue; }
```

## 실행

Node 24 이상이면 API 키 없이 실행됩니다.

```bash
cd web && npm ci
npm run build && npm run preview    # http://localhost:4321
npm test
```

데이터를 새로 받을 때만 `.env`에 `GENRANK_API_KEY=받은_키`를 적고 `node scripts/refresh.mjs`를 실행합니다.

## 문서

- [자세한 설명](docs/details.md): 재는 방법과 한계, AI 픽 숫자, 자동 갱신, 쓴 AI 도구, 사진과 글꼴 이용 조건
- 출처: [GenRank.com](https://www.genrank.com). 판매 순위나 현지인 설문이 아니라 AI가 답한 추천입니다.
- 영상과 그림 속 매장 사진: General Eccentric (CC BY-SA 2.0), Martin Falbisoner (CC BY-SA 4.0), Nielsoncaetanosalmeron (CC BY 4.0). 목소리는 Gemini TTS로 만든 AI 음성입니다.
