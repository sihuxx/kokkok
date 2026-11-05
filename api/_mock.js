// AI 키가 없거나 체험 모드일 때 쓰는 가짜 응답
// 말한 목적(goal)에 맞는 시나리오를 골라 단계별로 돌려줌
// box_2d: [ymin, xmin, ymax, xmax], 사진 크기를 0~1000으로 정규화한 좌표
const SCENARIOS = {
  cafe: {
    done: '잘하셨어요! 주문이 끝났어요',
    steps: [
      { step: '메뉴 고르기', target: '아메리카노', box_2d: [300, 120, 470, 480], instruction: '왼쪽 위 아메리카노를 눌러주세요' },
      { step: '옵션 고르기', target: 'HOT', box_2d: [420, 140, 560, 470], instruction: '따뜻한 커피는 왼쪽 HOT을 눌러주세요' },
      { step: '주문하기', target: '주문하기', box_2d: [780, 300, 900, 700], instruction: '아래쪽 주문하기를 눌러주세요' },
      { step: '결제', target: '', box_2d: null, instruction: '카드를 넣어주세요. 비밀번호는 직접 눌러주세요', isSensitive: true },
    ],
  },
  hospital: {
    done: '잘하셨어요! 수납이 끝났어요',
    steps: [
      { step: '업무 고르기', target: '수납', box_2d: [320, 520, 520, 880], instruction: '오른쪽 수납 버튼을 눌러주세요' },
      { step: '본인 확인', target: '', box_2d: null, instruction: '주민등록번호는 직접 눌러주세요. 이 화면은 저장하지 않아요', isSensitive: true },
      { step: '내역 확인', target: '확인', box_2d: [800, 330, 920, 670], instruction: '금액이 맞으면 아래쪽 확인을 눌러주세요' },
      { step: '결제', target: '', box_2d: null, instruction: '카드를 넣어주세요. 비밀번호는 직접 눌러주세요', isSensitive: true },
    ],
  },
  train: {
    done: '잘하셨어요! 예매가 끝났어요',
    steps: [
      { step: '도착역 고르기', target: '도착역', box_2d: [250, 520, 380, 900], instruction: '오른쪽 위 도착역을 눌러주세요' },
      { step: '날짜·시간 고르기', target: '조회하기', box_2d: [780, 250, 900, 750], instruction: '날짜를 고르고 아래쪽 조회하기를 눌러주세요' },
      { step: '열차 고르기', target: '일반실', box_2d: [400, 600, 520, 900], instruction: '원하는 시간 줄의 일반실을 눌러주세요' },
      { step: '결제', target: '', box_2d: null, instruction: '카드를 넣어주세요. 비밀번호는 직접 눌러주세요', isSensitive: true },
    ],
  },
};

function pickScenario(goal = '') {
  if (/병원|수납|진료|접수|약국/.test(goal)) return SCENARIOS.hospital;
  if (/기차|열차|KTX|ktx|표|예매|버스/.test(goal)) return SCENARIOS.train;
  return SCENARIOS.cafe;
}

export function mockAnalyze(history = [], goal = '') {
  const { steps, done } = pickScenario(goal);
  const index = history.length;
  if (index >= steps.length) {
    return {
      step: '완료',
      stepIndex: steps.length,
      totalSteps: steps.length,
      target: '',
      box_2d: null,
      instruction: done,
      direction: null,
      isSensitive: false,
      done: true,
      mock: true,
    };
  }
  return {
    stepIndex: index + 1,
    totalSteps: steps.length,
    direction: null,
    isSensitive: false,
    done: false,
    ...steps[index],
    mock: true,
  };
}
