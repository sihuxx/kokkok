// AI 키가 없거나 체험 모드일 때 쓰는 가짜 응답
// 말한 목적(goal)에 맞는 시나리오를 골라 단계별로 돌려줌 (금액·이름은 체험용 예시)
// box_2d: [ymin, xmin, ymax, xmax], 사진 크기를 0~1000으로 정규화한 좌표
const CARD = { step: '카드 결제', target: '', box_2d: null, instruction: '카드를 넣어주세요. 비밀번호는 직접 눌러주세요', isSensitive: true };

const SCENARIOS = {
  cafe: {
    done: '잘하셨어요! 주문이 끝났어요',
    steps: [
      { step: '메뉴 고르기', target: '아메리카노', box_2d: [300, 120, 470, 480], instruction: '왼쪽 위 아메리카노를 눌러주세요' },
      { step: '옵션 고르기', target: 'HOT', box_2d: [420, 140, 560, 470], instruction: '따뜻한 커피는 왼쪽 HOT을 눌러주세요' },
      {
        step: '결제 확인',
        target: '결제하기',
        box_2d: [800, 300, 920, 700],
        instruction: '금액을 확인하고 아래쪽 결제하기를 눌러주세요',
        payment: { kind: '결제', items: ['아메리카노 HOT 1잔'], amount: '4,500원', recipient: '', warning: '' },
      },
      CARD,
    ],
  },
  hospital: {
    done: '잘하셨어요! 수납이 끝났어요',
    steps: [
      { step: '업무 고르기', target: '수납', box_2d: [320, 520, 520, 880], instruction: '오른쪽 수납 버튼을 눌러주세요' },
      { step: '본인 확인', target: '', box_2d: null, instruction: '주민등록번호는 직접 눌러주세요. 이 화면은 저장하지 않아요', isSensitive: true },
      {
        step: '내역 확인',
        target: '확인',
        box_2d: [800, 330, 920, 670],
        instruction: '금액이 맞으면 아래쪽 확인을 눌러주세요',
        payment: { kind: '결제', items: ['외래 진료비'], amount: '12,300원', recipient: '', warning: '' },
      },
      CARD,
    ],
  },
  train: {
    done: '잘하셨어요! 예매가 끝났어요',
    steps: [
      { step: '도착역 고르기', target: '도착역', box_2d: [250, 520, 380, 900], instruction: '오른쪽 위 도착역을 눌러주세요' },
      { step: '날짜·시간 고르기', target: '조회하기', box_2d: [780, 250, 900, 750], instruction: '날짜를 고르고 아래쪽 조회하기를 눌러주세요' },
      { step: '열차 고르기', target: '일반실', box_2d: [400, 600, 520, 900], instruction: '원하는 시간 줄의 일반실을 눌러주세요' },
      CARD,
    ],
  },
  bank: {
    done: '잘하셨어요! 이체가 끝났어요',
    steps: [
      { step: '이체 메뉴', target: '이체', box_2d: [180, 60, 300, 330], instruction: '왼쪽 위 이체를 눌러주세요' },
      { step: '받는 분 입력', target: '다음', box_2d: [840, 80, 940, 920], instruction: '받는 분 계좌를 입력하고 아래쪽 다음을 눌러주세요' },
      {
        step: '송금 확인',
        target: '보내기',
        box_2d: [840, 80, 940, 920],
        instruction: '받는 분과 금액을 확인하고 아래쪽 보내기를 눌러주세요',
        payment: {
          kind: '송금',
          items: [],
          amount: '500,000원',
          recipient: '김○○',
          warning: '모르는 사람이 시켜서 보내는 돈이라면 멈추고 가족에게 먼저 확인하세요',
        },
      },
      { step: '비밀번호', target: '', box_2d: null, instruction: '비밀번호는 직접 눌러주세요. 이 화면은 저장하지 않아요', isSensitive: true },
    ],
  },
};

function pickScenario(goal = '') {
  if (/병원|수납|진료|접수|약국/.test(goal)) return SCENARIOS.hospital;
  if (/송금|이체|은행|계좌/.test(goal)) return SCENARIOS.bank;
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
      payment: null,
      done: true,
    };
  }
  return {
    stepIndex: index + 1,
    totalSteps: steps.length,
    direction: null,
    isSensitive: false,
    payment: null,
    done: false,
    ...steps[index],
  };
}

export function mockAsk(question = '') {
  if (/카드/.test(question)) {
    return {
      answer: '카드는 보통 키오스크 화면 아래쪽 카드 투입구에 꽂아요. 칩이 위로 오게 넣어주세요',
      target: '',
      box_2d: null,
    };
  }
  return {
    answer: '체험 모드라 예시로 답해드려요. 지금은 화면에 노란색으로 표시된 버튼을 누르시면 돼요',
    target: '',
    box_2d: null,
  };
}

export function mockSuggest() {
  return {
    place: '카페 키오스크',
    greeting: '카페 주문 화면이에요. 무엇을 하실 건가요?',
    suggestions: ['커피 주문하기', '음료 주문하기', '쿠폰 사용하기'],
  };
}
