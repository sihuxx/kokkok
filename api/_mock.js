// API 키가 없을 때 쓰는 체험용 가짜 응답 (카페 주문 시나리오)
// box_2d: [ymin, xmin, ymax, xmax], 사진 크기를 0~1000으로 정규화한 좌표
const STEPS = [
  {
    step: '메뉴 고르기',
    target: '아메리카노',
    box_2d: [300, 120, 470, 480],
    instruction: '왼쪽 위 아메리카노를 눌러주세요',
  },
  {
    step: '옵션 고르기',
    target: 'HOT',
    box_2d: [420, 140, 560, 470],
    instruction: '따뜻한 커피는 왼쪽 HOT을 눌러주세요',
  },
  {
    step: '주문하기',
    target: '주문하기',
    box_2d: [780, 300, 900, 700],
    instruction: '아래쪽 주문하기를 눌러주세요',
  },
  {
    step: '결제',
    target: '',
    box_2d: null,
    instruction: '카드를 넣어주세요. 비밀번호는 직접 눌러주세요',
    isSensitive: true,
  },
];

export function mockAnalyze(history = []) {
  const index = history.length;
  if (index >= STEPS.length) {
    return {
      step: '완료',
      stepIndex: STEPS.length,
      totalSteps: STEPS.length,
      target: '',
      box_2d: null,
      instruction: '잘하셨어요! 주문이 끝났어요',
      direction: null,
      isSensitive: false,
      done: true,
      mock: true,
    };
  }
  const s = STEPS[index];
  return {
    stepIndex: index + 1,
    totalSteps: STEPS.length,
    direction: null,
    isSensitive: false,
    done: false,
    ...s,
    mock: true,
  };
}
