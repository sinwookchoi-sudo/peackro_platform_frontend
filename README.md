# Peackro Insight

B2B 세일즈 팀을 위한 딜 파이프라인 대시보드 (Vite + React + TypeScript).

## 실행

```bash
npm install
cp .env.example .env   # DART_API_KEY 입력
npm run dev
```

## 화면

| 주소 | 화면 |
| --- | --- |
| `#pipeline` | 리드 파이프라인 칸반 보드 |
| `#customers` | 고객·리드 표 (검색·필터·정렬) |
| `#followup` | 15일 이상 무연락 딜 재연락 안내 |
| `#recommend` | DART 공시 기반 매일 새 리드 5곳 추천 |

## 새 리드 추천 (OpenDART)

- [OpenDART](https://opendart.fss.or.kr)에서 무료 인증키를 발급받아 `.env`의 `DART_API_KEY`에 넣습니다.
- 최근 7일 안에 공시를 낸 상장사(유가증권·코스닥·코넥스) 중 파이프라인에 없는 회사를 날짜 기준으로 섞어 5곳을 고릅니다. 같은 날에는 같은 추천이 나오고, 결과는 브라우저에 캐시되어 DART는 하루 한 번만 호출합니다.
- OpenDART는 CORS를 지원하지 않아서, 브라우저 대신 Vite 서버(`vite.config.ts`의 `/api/dart` 프록시)가 키를 붙여 호출합니다. 키는 화면 코드에 들어가지 않습니다.
- 이 프록시는 `npm run dev` / `npm run preview`에서만 동작합니다. 정적 호스팅에 배포할 때는 같은 역할을 하는 서버 함수가 필요합니다.
- 키가 없거나 연결에 실패하면 가상의 샘플 회사를 보여주고 화면에 안내를 표시합니다.
