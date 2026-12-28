# 피크로's Lead

B2B 세일즈 팀을 위한 딜 파이프라인 대시보드 (Vite + React + TypeScript).

## 실행

백엔드(Spring Boot)가 함께 실행 중이어야 합니다. `/api` 요청은 기본적으로 `http://localhost:8080`으로 넘어가고,
포트가 다르면 `.env.local`에 `VITE_API_TARGET=http://localhost:8081`처럼 지정합니다.

```bash
npm install
npm run dev
```

딜 데이터는 모두 백엔드 DB에 저장됩니다 (`/api/deals`). 되돌리기 기록도 서버에 하나뿐이라, 다른 사용자가 한 마지막 변경도 되돌려집니다.

## 화면

| 주소·버튼 | 기능 |
| --- | --- |
| `#pipeline` | 리드 파이프라인 칸반 보드 |
| `#customers` | 고객·리드 표 (검색·필터·정렬, 행별 삭제) |
| `#companies` | 기업 조회: 딜을 회사 단위로 묶어 검색·필터·정렬, 상세에서 인사이트·활동 기록 |
| `#followup` | 15일 이상 무연락 딜 재연락 안내 |
| `새 리드 추천받기` 버튼 | DART 공시 기반 오늘의 추천 리드 5곳 (백엔드 `/api/lead-recommendations`) |
| 지갑 버튼 | 메타마스크 지갑 로그인 (Sepolia, 백엔드 `/api/auth`) |

DART API 키와 로그인 필요 여부는 백엔드에서 설정합니다.
