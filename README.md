# 같은 물건 다른 추천

묻는 언어마다 AI 1위가 달라요. 일본이나 미국 매장에서 장을 보는 한국인이 품목을 고르면, 그 나라 말로 AI에게 물었을 때 추천받은 제품을 보여주고, 직원에게 보여줄 현지어 이름을 화면 가득 띄워 줍니다.

- 바로 써 보기: https://otherpick.pages.dev
- 시연 영상(53초): https://www.youtube.com/watch?v=3SGObpmO8Uk
- 일본 45개, 미국 41개 품목 (2026년 12월판)
- 출처: [GenRank.com](https://www.genrank.com). 순위 옆마다 그 데이터가 나온 GenRank 페이지와 측정 주를 적었습니다.
- GenRank.com 개발·영상 공모전 2027 개발 트랙 참가작, 참가번호 0403

## 무엇을 하나

1. 품목을 고르면 한국어, 일본어, 영어로 물었을 때의 1위가 노선도로 갈라져 나옵니다.
2. `직원에게 보여주기`를 누르면 현지어 제품명과 물어볼 말이 화면 전체에 뜹니다. 직원 쪽으로 돌리고, 직원은 있어요/없어요를 눌러 답합니다. 소리로 들려줄 수도 있습니다.
3. 살 것을 담아 두고 매장에서 하나씩 지웁니다. 담은 뒤에 순위가 바뀌면 알려 줍니다. 한 번 연 화면은 인터넷이 끊겨도 열립니다.
4. 제품마다 주소가 있어서 `보내기`로 여행 간 사람에게 부탁할 수 있습니다. 링크 그림에도 현지어 이름이 크게 적혀 있어 그림만 직원에게 보여줘도 됩니다.
5. 한국에서 쓰던 제품 이름을 넣으면 현지어로 물었을 때 몇 위인지 알려 줍니다. 1~3위 밖이어도 AI 답에 나왔으면 어느 질문에서 AI 몇 개가 추천했는지 보여줍니다. `/my/`에서는 여러 개를 한꺼번에 고르고 결과를 링크로 보낼 수 있습니다. 없거나 직원이 없다고 답하면 쓰임이 같은 다른 제품만 대신 띄웁니다. 주방세제 대신 빨래 세제를 내밀지 않습니다.
6. `/ai/`에서 똑같은 질문 24개를 AI 5개에 세 언어로 물은 답을 견줍니다. 세 언어 모두 추천이 나온 111번 중 77번은 맨 먼저 추천한 브랜드가 모두 달랐습니다. 답이 원래 들쭉날쭉해서가 아닌지도 확인했습니다. 86번을 한국어로 3주 뒤 다시 물으면 44번이 같은 브랜드였는데, 언어를 바꾸면 일본어 12번, 영어 16번만 같았습니다.
7. `/diff/`에서 같은 품목 41개의 1위를 견줍니다. 한국어로 물으면 한국 브랜드가 22개, 일본어로 물으면 일본 브랜드가 32개, 영어로 물으면 미국 브랜드가 27개입니다. 한국어 1위가 지난주와 바뀐 품목도 보여줍니다.

세 언어는 모두 같은 주(2026-11-29)에 측정한 순위와 답으로 견줍니다. 한국어는 매주, 일본어와 영어는 몇 주에 한 번 측정되므로 주별 순위 API로 한국어를 현지어와 같은 주에 맞춥니다.

GenRank 순위에 더 붙인 것: 한국어 제품 이름과 설명, 매장 진열대에 적힌 분류 글자, 사는 나이 제한이나 전압 같은 주의할 점, 매장에서 살 수 없는 제품 걸러내기, 1위 브랜드가 처음 나온 나라, 언어마다 다르게 적힌 같은 브랜드 묶기, 한 품목 안에서 쓰임이 다른 제품 나누기. 모두 `web/content/`에 있습니다.

## 실행

Node 24 이상이 필요합니다.

```bash
cd web
npm ci
npm run build                       # dist/ 에 정적 사이트를 만듭니다
npm run preview                     # http://localhost:4321
npm test
```

저장소에 정리된 데이터(`web/src/data/`)가 들어 있어서 API 키 없이도 위 명령이 모두 됩니다. 배포할 때는 `SITE_URL=https://otherpick.pages.dev npm run release`를 씁니다. 다른 곳에 올리면 그 주소를 넣습니다. 시험을 돌리고, 대표 주소와 공유 그림이 맞는지, 검색을 막는 표시나 키가 섞이지 않았는지 확인합니다.

### 데이터를 직접 받으려면

[API 키](https://www.genrank.com/api-key)를 받아 저장소 맨 위 `.env`에 적습니다. `.env`는 커밋되지 않습니다.

```bash
echo 'GENRANK_API_KEY=받은_키' > .env
node scripts/refresh.mjs            # 새 측정이 있을 때만 다시 받습니다
cd web && npm run prep && npm run build
```

`npm run prep`은 데이터, 글꼴, 공유 그림을 다시 만듭니다. `.github/workflows/refresh.yml`은 저장소 Secrets에 `GENRANK_API_KEY`가 있으면 화~토 새벽에 같은 일을 합니다. `CLOUDFLARE_API_TOKEN`과 `CLOUDFLARE_ACCOUNT_ID`까지 있으면 배포도 이어서 합니다.

## 쓴 GenRank.com API

기본 주소는 `https://www.genrank.com/api/v2`입니다. 사이트를 만들 때만 부르고, 사용자 브라우저는 API를 부르지 않습니다.

| 경로 | 쓰는 곳 | 코드 |
|---|---|---|
| `GET /runs?language=ko\|ja\|en` | 새 측정이 끝났는지 확인, 화면의 측정 주 | `scripts/refresh.mjs` |
| `GET /categories?language=ko\|ja\|en` | 품목별 1~3위와 한국어 1위 | `scripts/refresh.mjs` |
| `GET /categories/{key}/history?language=ko&weeks=8` | 현지어와 같은 주의 한국어 1~3위, 주마다 바뀐 한국어 1위 | `scripts/collect.mjs` |
| `GET /categories/{key}/questions?language=ja\|en` | 품목에 딸린 질문 목록 | `scripts/collect.mjs` |
| `GET /questions/results?language=ko\|ja\|en&slugs=...` | 질문별 AI 답, 추천한 AI, AI가 참고한 글, 같은 질문의 언어별 답 | `scripts/collect.mjs` |
| `GET /questions/{slug}/results?language=ko&week=...` | 현지어와 같은 주에 물은 한국어 답, 가장 최근 주에 다시 물은 한국어 답 | `scripts/collect.mjs` |

화면 값이 응답의 어디에서 왔는지:

| 화면 | `web/src/data/` | API 응답 |
|---|---|---|
| 순위 | `products[].rank` | `/categories`의 `leaders` 순서 |
| 현지어 이름 | `products[].local` | `leaders[].name` |
| AI 6개 중 4개 추천 | `products[].ais`, `aisTotal` | `/questions/results`의 `responses[]`를 `model_id`로 겹치지 않게 센 수 |
| 맨 먼저 추천한 것 | `same.json`의 `cells[]` | `responses[].entities[]` 가운데 `rank`가 가장 앞선 것 |
| AI가 참고한 글 | `products[].sources` | 답 본문과 출처 목록의 링크 |
| 주마다 바뀐 1위 | `items[].koWeeks` | `/history`의 `points[]`에서 `rank`가 1인 것 |

받은 원본 응답은 `data/raw/`에 저장해 두고 다시 씁니다. GenRank 이용 조건에 따라 원본은 저장소에 올리지 않고, 화면에 쓰는 품목의 상위 제품만 `web/src/data/`에 남깁니다.

## 오류가 나면

- API가 느리거나 실패하면 네 번까지 다시 부르고, 하루 한도를 다 쓰면 멈춘 자리부터 다음에 이어받습니다. 빈 순위가 오면 저장하지 않고 지금 데이터를 그대로 둡니다. 자동 갱신이 실패하면 화면 맨 위에 전에 받은 순위라고 알립니다.
- 규칙에 맞지 않는 데이터(순위가 겹치거나 제품이 없는 품목)가 있으면 `build-data`가 멈추고 사이트를 바꾸지 않습니다.
- 화면에서는 검색 결과가 없을 때, 약처럼 다루지 않는 품목일 때, 아직 AI별 답을 못 받은 품목일 때, 인터넷이 끊겼을 때, 측정한 지 오래됐을 때 각각 다른 안내가 나옵니다.

## 폴더

- `scripts/` GenRank API에서 받기
- `web/scripts/` 화면용 데이터, 글꼴, 공유 그림 만들기
- `web/content/` 화면 문구, 번역, 진열대 글자, 주의할 점
- `web/src/` Astro 사이트. 주소는 `/`, `/us/`, `/my/`, `/diff/`, `/ai/`, `/{나라}/{품목}/`, `/{나라}/{품목}/{제품}/`, `/{나라}/q/{질문}/`
- `web/test/` 데이터, 검색, 검색 노출 시험

## 만든 방법

기획과 확인은 김남주가 했습니다. AI 도구는 이렇게 썼습니다.

- 코드, 제품 이름 번역, 쓰임 나누기, 브랜드 나라와 주의할 점 조사: Claude
- 화면 문구 다듬기: Gemini, Claude
- 품목 그림: 이미지 생성 모델. 실제 제품 모습이 아닙니다.
- 고칠 점 찾기: GPT, Claude, Gemini에게 대회 심사 기준으로 채점하게 하고 지적받은 곳을 고쳤습니다.

시연 영상은 배포한 사이트를 녹화해 Claude로 편집했고, 목소리는 Gemini TTS입니다.

글꼴은 [Pretendard](https://github.com/orioncactus/pretendard), BIZ UDPGothic, Overpass를 썼습니다. 모두 SIL Open Font License 1.1입니다.

판매 순위나 현지인 설문이 아니라 AI가 답한 추천입니다.
