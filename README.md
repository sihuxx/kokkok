# 콕콕

> 카메라로 비추고 말하면, 누를 곳을 콕콕 짚어주는 어르신 키오스크 도우미

2026 K-AWARDS 고등부 AI 서비스 혁신 부문 출품작. 키오스크 화면을 폰 카메라로 비추면 AI가 화면을 이해하고, 눌러야 할 버튼을 **노란 표시 + 큰 자막 + 음성**으로 한 단계씩 안내하는 웹 서비스(PWA).

## 주요 기능

- **음성으로 목적 말하기**: 브라우저 내장 음성 인식(Web Speech API, 한국어)
- **AI 화면 이해**: 카메라 화면을 비전 AI(OpenAI 또는 Gemini)로 분석해 지금 단계와 누를 버튼 판단
- **누를 곳 표시**: AI가 준 좌표를 카메라 화면 위 노란 링으로 표시
- **자막 + 음성 안내**: 버튼 이름을 노란색으로 강조한 큰 자막, 같은 문장을 음성으로 읽기
- **화면 변화 자동 감지**: 버튼을 눌러 화면이 바뀌면 다음 단계 자동 분석
- **방향 안내**: 버튼이 화면 밖에 있으면 "폰을 조금 아래로" 같은 방향 화살표
- **안심 규칙**: 비밀번호·카드번호 화면은 표시 없이 "직접 눌러주세요" 안내, 영상 저장 없음
- **말로 물어보기**: 안내 중 "카드 어디 넣어?"처럼 물으면 AI가 지금 화면을 보고 답변, 관련 위치 표시
- **사진으로 물어보기**: 은행·예매 앱 화면 캡처나 키오스크 사진을 올려 같은 방식으로 안내 (PC 테스트용으로도 사용)
- **결제·송금 안전 확인**: 결제 화면의 메뉴·금액, 송금 화면의 받는 분·금액을 크게 보여주고 읽어주기, 송금 시 보이스피싱 주의 안내
- **외국어 안내**: 한국어·영어·중국어·일본어·베트남어로 AI 안내와 음성 제공
- **보기 설정**: 글씨 크기, 말 속도, 음성 안내 켜기·끄기, 안내 언어 (브라우저에 저장)

## 화면 흐름

시작(말하기) → 확인 → 카메라 안내 또는 사진 안내(반복) → 완료 · 시작 화면에서 보기 설정

## 기술 구성

| 구분 | 사용 기술 |
|---|---|
| 프론트 | React 18 + Vite, PWA 매니페스트 |
| 폰트 | Pretendard |
| 서버 | Vercel 서버리스 함수 (`api/analyze.js`), API 키 보호용 |
| AI | OpenAI · OpenRouter · Gemini 중 선택 (`.env`의 `AI_PROVIDER`, 없으면 키가 있는 순서대로) |
| 브라우저 기능 | `getUserMedia`(카메라), Web Speech API(음성 인식·합성), Canvas(화면 변화 감지) |

## 폴더 구조

```
api/
  analyze.js        AI 분석 서버 함수 (키 없으면 체험용 가짜 응답)
  _mock.js          체험용 카페 주문 시나리오
src/
  App.jsx           화면 흐름 관리
  screens/          시작 · 보기 설정 · 확인 · 카메라 안내 · 사진 안내 · 완료 화면
  components/       자막 영역, 물어보기 버튼, 결제 확인 카드, 아이콘
  lib/
    settings.jsx    보기 설정 저장과 공유
    image.js        사진 파일 → JPEG 변환
    speech.js       음성 인식 훅, 음성 안내
    camera.js       카메라 켜기, 화면 캡처
    frameChange.js  화면 변화 감지 훅
    geometry.js     AI 좌표 → 화면 위치 변환
    api.js          서버 호출
  styles.css        디자인 토큰과 스타일
public/
  manifest.webmanifest, icon.svg
```

## 실행 방법

```bash
npm install
cp .env.example .env   # OPENAI_API_KEY 또는 GEMINI_API_KEY 입력 (비워두면 체험 모드)
npm run dev
```

- 같은 와이파이의 폰에서 테스트할 때는 카메라가 HTTPS에서만 켜지는 점 주의. Vercel 배포 주소로 테스트 권장
- 주소 끝에 `?mock=1` 을 붙이면 API 키가 있어도 체험 모드로 동작

## 배포 (Vercel)

1. GitHub 레포를 Vercel에 연결 (Framework: Vite 자동 인식)
2. Project Settings → Environment Variables에 `OPENAI_API_KEY`, `OPENAI_MODEL` (또는 Gemini 키) 추가
3. 배포 후 나온 HTTPS 주소를 폰 크롬으로 열고, 메뉴의 "홈 화면에 추가"로 앱처럼 설치

## AI 응답 형식

```json
{
  "step": "메뉴 고르기",
  "stepIndex": 2,
  "totalSteps": 4,
  "target": "아메리카노",
  "box_2d": [300, 120, 470, 480],
  "instruction": "왼쪽 위 아메리카노를 눌러주세요",
  "direction": null,
  "isSensitive": false,
  "done": false
}
```

- `box_2d`: `[ymin, xmin, ymax, xmax]`, 사진 크기를 0~1000으로 정규화한 좌표
- `direction`: 버튼이 안 보일 때 `up` `down` `left` `right` `closer` `farther`
- `isSensitive`: 비밀번호·카드 정보 화면 여부

## 알아둘 점

- 모델 이름과 좌표 형식은 Gemini 공식 문서 기준으로 확인 필요
- iOS Safari는 음성 인식이 불안정할 수 있어 시연은 안드로이드 크롬 권장
- 음성 인식을 지원하지 않는 브라우저에서는 글자 입력으로 대체
- 화면 변화 감지 기준값(`changeThreshold`, `stableMs`)은 실제 키오스크에서 테스트하며 조정 필요
