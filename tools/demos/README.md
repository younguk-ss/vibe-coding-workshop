# 02 예시 영상 만들기

`img/demos/` 에 있는 예시 영상(mp4)과 첫 장면 그림(webp)을 만드는 장면과 도구입니다. 사이트에는 올라가지 않습니다(`.vercelignore`).

| 파일 | 내용 |
|---|---|
| `game3d.js` | 3D 웹게임 (Three.js 실제 3D 장면) |
| `shader.js` | 웹캠 손동작, 이미지 분류 AI (빛을 계산해 그린 3D 물체) |
| `canvas2d.js` | 2D 게임, 시뮬레이션 |
| `lesson.js` | 안내 페이지, 카드 분류, 퀴즈, 그래프, 지도, 아카이브 |
| `work.js` | 소개 페이지, 대시보드, 칸반, 캘린더, 표 정리, 문서, 발표, 흐름도 |
| `ui.css` | 화면 모양 |
| `render.mjs` | 크롬으로 한 장씩 찍어 영상으로 만드는 도구 |

## 다시 만들기

Node 22 이상, 크롬, ffmpeg가 필요합니다. 아카이브 화면은 다른 예시의 표지를 쓰므로 표지를 먼저 찍습니다.

```bash
COVERS=/tmp/covers node render.mjs /tmp/covers still
```

```bash
COVERS=/tmp/covers FFMPEG=ffmpeg node render.mjs ../../img/demos video
```

이름을 뒤에 붙이면 그것만 만듭니다(예: `video game3d map`).

## 쓴 자료

- 3D 그림글자: Microsoft Fluent Emoji (MIT)
- 지도: © OpenStreetMap contributors. 영상 안의 저작권 표기를 지우지 마세요.
- 글꼴: Pretendard (OFL), 3D: Three.js (MIT)
- 그래프·대시보드·표의 숫자는 화면을 보여 주려고 지어낸 예시입니다.
