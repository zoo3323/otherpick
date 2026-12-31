# AI 추천 스캐너

일본이나 미국 매장에서 진열대를 휴대폰으로 비추면 **AI가 추천한 제품만 색이 남고** 이름과 숫자가 뜨는 웹앱입니다. 찾는 제품이 없으면 직원에게 보여줄 현지어 이름을 화면 가득 띄웁니다.

GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작(0403)이고, 예선을 통과했습니다. ([작품 페이지](https://www.genrank.com/ko-kr/contest/works/dev/0403))

1인 개발 · 2026.12 ~ · 일본 45개, 미국 41개 품목 · 테스트 349개 · **[바로 써 보기](https://otherpick.pages.dev)**

## 시연 영상

https://github.com/user-attachments/assets/75e1643a-7922-4fef-8916-c1fc9f8570a1

[유튜브에서 보기](https://www.youtube.com/watch?v=4xGp5hkQusc) · 진열대는 실제 매장 사진이고, 결과는 미리 읽어 둔 예시입니다.

## 대회

[GenRank.com](https://www.genrank.com)은 AI 서비스 6곳에 매주 같은 질문을 하고, 답에 나온 브랜드를 세어 순위를 냅니다. 개발 트랙의 과제는 이 데이터를 API로 받아 앱, 서비스, 게임을 만드는 것입니다.

배포한 서비스, 소스 코드, 시연 영상을 제출하면 AI 심사위원 여섯이 독창성, 데이터의 새 쓰임, 사용자와 문제, 핵심 기능, 디자인, 안정성 등을 심사합니다. 설명에만 있고 작품에서 보이지 않는 기능은 점수가 없습니다. 순위표를 다시 그린 대시보드가 아니라 "이 데이터로 이런 것도 되는구나" 싶은 작품을 뽑기 때문에, 순위를 보여 주는 대신 **순위가 필요한 자리에서 쓰이게 하는 것**이 핵심이었습니다.

## 아이디어와 구현

일본 편의점 냉장고 앞에서 무엇을 살지 모르는 한국인 여행자를 대상으로 잡았습니다. AI는 무엇을 살지는 말해도 진열대에서 어떻게 알아보는지는 거의 말하지 않습니다. 일본어로 물은 AI 답 882편(질문 158개, AI 6개) 중 포장 색을 알려준 답은 **9편**, 매장 안 어디에 있는지 알려준 답은 **6편**입니다. 그래서 **추천을 글로 읽는 대신 진열대 위에 바로 표시하자**는 것이 아이디어입니다.

<p align="center"><img src="docs/diagram.jpg" width="820" alt="구조: GenRank.com API로 만든 추천 목록과 진열대 사진에서 읽은 이름을 맞춰, 추천 제품만 색으로 표시하고 직원에게 보여주기와 담아 두기로 이어진다"></p>

- **추천 목록**: 추천은 그 나라 말로 물은 답에서 가져옵니다. 한국어로 물은 3위 안 123개 중 일본어 3위 안에도 있는 같은 제품은 **3개**뿐이고, 같은 AI에 같은 질문을 세 언어로 물은 111번 중 **77번**은 첫 추천 브랜드가 모두 달랐습니다.
- **언어를 바꾸자 보인 것**: 일본어로 물으면 쿠션·베이스 **1위가 한국 제품**(티르티르 쿠션)인데, 한국어로 물으면 3위 안에 없습니다. 현지어 3위 안에 든 한국 제품 6개 중 **4개**가 그렇습니다. ([출처 링크와 함께 보기](https://otherpick.pages.dev/diff/))
- **이름 읽기**: 사진을 여러 칸으로 나눠 Gemma 4가 포장의 글자를 읽습니다. 모델에 추천 목록을 주면 진열대에 없는 제품도 있다고 답해서, 모델은 글자만 읽고 맞추기는 코드가 합니다.
- **맞추기**: 추천 목록(일본 959개, 미국 3,110개)과 대조하고, 크게 잘라 한 번 더 읽어 두 번 모두 같은 제품일 때만 인정합니다.
- **표시**: 주변은 흑백이 되고 추천 제품만 색이 남습니다. 휴대폰을 움직여도 이름표가 제품을 따라갑니다. 사진은 저장하지 않습니다.
- **매장에서 할 일**: 직원이 "없습니다"를 누르면 쓰임이 같은 다음 제품이 뜹니다. 살 것을 담아 두면 그 뒤에 바뀐 순위를 "담을 때 1위, 지금 3위"처럼 [알려 주고](web/src/scripts/picked.js), 한 번 연 화면은 인터넷 없이도 열립니다. 한국어 순위는 매주 새로 나옵니다. 12월 27일 주에는 품목 41개 중 5개의 한국어 1위가 지난주와 달라졌습니다.
- **화면**: 언어마다 갈라지는 1위는 노선도로, 직원에게 보여줄 이름은 역 안내판처럼 크게 그렸습니다. 노란색은 숫자가 가장 높은 제품과 가장 중요한 버튼에만 씁니다. 긴 이름은 화면 폭에 맞춰 글자를 줄이고, 휴대폰 주소창과 카메라 구멍을 피해 놓습니다. 360x640부터 1920x1080까지 아홉 크기를 크롬에서 확인했습니다. ([휴대폰 그림](docs/details.md#화면), [`global.css`](web/src/styles/global.css))
- **출처**: 순위, 제품, 질문 옆에 그것이 나온 GenRank.com 페이지 링크와 측정 주를 적습니다. 예를 들어 [맥주 화면](https://otherpick.pages.dev/jp/beer/)의 순위 옆 링크는 [ja-jp/c/products-food-beer](https://www.genrank.com/ja-jp/c/products-food-beer)입니다. 포장 색을 말한 답의 예는 [진 질문](https://www.genrank.com/ja-jp/q/gins-ja)의 "파란 병"입니다.
- **오류 안내**: 빈 결과는 "AI가 추천한 제품 없음"([`scan.js`](web/src/scripts/scan.js)), 느린 응답은 "인터넷이 느려 전에 저장한 화면을 표시합니다"([`sw.js`](web/public/sw.js)), API 오류는 "새 순위를 받지 못해 전에 받은 순위를 표시합니다"([`app.js`](web/src/scripts/app.js))라고 화면에 적습니다. 인터넷 끊김과 검색 결과 없음도 문구가 따로 있습니다. ([전체 문구](docs/details.md#오류-처리))

날짜를 따로 적지 않은 숫자는 모두 GenRank.com 2026년 11월 29일 주 측정입니다. ([세는 코드](web/scripts/count-answers.mjs), [찾은 답 목록](web/content/jp/answer-facts.json))

## 기술

Astro (미리 만든 HTML 880여 쪽), Cloudflare Pages, Workers AI (Gemma 4), D1, 서비스 워커, GenRank.com API v2

- 품목, 제품, 질문마다 주소가 따로 있고 쪽마다 제목, 설명, 공유 그림이 다릅니다.
- 쓴 GenRank.com API: `/runs`, `/categories`, `/categories/{key}/history`, `/categories/{key}/questions`, `/questions/results`, `/questions/{slug}/results`. [`genrank-api.js`](web/src/lib/genrank-api.js) 한 파일에서 부르고, 응답을 저장해 두었다가 [새 측정 주일 때만](scripts/refresh.mjs) 다시 받습니다.
- 기획과 확인은 직접 했고, 코드는 Claude로 작성했습니다.

## 실행

Node 24 이상이면 API 키 없이 실행됩니다.

```bash
cd web && npm ci
npm run build && npm run preview    # http://localhost:4321
npm test
```

데이터를 새로 받을 때만 `.env`에 `GENRANK_API_KEY=받은_키`를 적고 `node scripts/refresh.mjs`를 실행합니다.

## 문서

- [자세한 설명](docs/details.md): 화면, 재는 방법과 한계, AI 픽 숫자, API 응답과 화면 값의 짝, 오류 처리, 자동 갱신, 쓴 AI 도구, 사진과 글꼴 이용 조건
- 출처: [GenRank.com](https://www.genrank.com). 판매 순위나 현지인 설문이 아니라 AI가 답한 추천입니다.
- 영상 속 매장 사진: General Eccentric (CC BY-SA 2.0), Martin Falbisoner (CC BY-SA 4.0), Nielsoncaetanosalmeron (CC BY 4.0). 목소리는 Gemini TTS로 만든 AI 음성입니다.
