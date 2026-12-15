# 산사 (temple-room)

산사(山寺)를 거니는 작은 온라인 공간입니다. Vite + React + TypeScript 로 만들었고, 그림은 Canvas 2D, 소리는 Web Audio 로 합성합니다. 이미지·음원 파일은 쓰지 않습니다.

```bash
npm install
npm run dev   # http://localhost:5174/?room=maru&instance=0&region=apac
```

## 주소

| 파라미터 | 값 | 기본값 |
| --- | --- | --- |
| `room` | `maru`(대웅전 마루) · `madang`(앞마당) · `sup`(숲길) | `maru` |
| `instance` | `0`–`9`, 같은 방의 분리된 사본 | `0` |
| `region` | `apac` · `na` · `eu` | `apac` |

방을 옮기거나 인스턴스를 바꾸면 주소도 함께 바뀝니다.

## 할 수 있는 것

- WASD·방향키 또는 클릭으로 걷기, 출입구로 걸어 나가면 다른 방으로 이동
- `E`: 방석·너럭바위에 앉아 좌선(호흡 안내), 향 피우기, 범종 치기, 연못에 조약돌 던지기
- `Enter`: 채팅(말풍선)
- 실제 시각에 따라 낮·밤이 바뀜(오른쪽 위 버튼으로 고정 가능). 밤에는 석등·연등이 켜지고 숲에 반딧불이가 나옴
- 상주하는 스님·방문객(NPC)이 돌아다니고, 마루에서는 스님이 목탁을 침

## 접속자 공유

`src/net.ts` 는 지금 `BroadcastChannel` 을 써서 **같은 브라우저의 다른 탭**끼리만 서로를 봅니다.
채널 이름이 `region:room:instance` 로 나뉘어서 같은 주소를 연 탭끼리만 만납니다.
여러 기기에서 함께 쓰려면 같은 `NetMsg` 를 주고받는 WebSocket 서버를 두고 `Net` 클래스만 바꾸면 됩니다.

## 파일

| 파일 | 내용 |
| --- | --- |
| `src/rooms.ts` | 방 배치(물체·출입구·NPC·대사) |
| `src/engine.ts` | 이동·충돌·NPC·상호작용·입자·동기화 |
| `src/render.ts` | 캔버스 그리기(바닥은 캐시) |
| `src/audio.ts` | 범종·목탁·풍경·바람 소리 합성 |
| `src/net.ts` | 접속자 메시지 채널 |
| `src/App.tsx`, `src/Scene.tsx` | 입장 화면, HUD, 게임 루프 |
