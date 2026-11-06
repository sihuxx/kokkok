// AI 키가 없거나 체험 모드일 때 쓰는 가짜 응답
// 말한 목적(goal)에 맞는 시나리오를 골라 단계별로 돌려줌 (금액·이름은 체험용 예시)
// 카페·병원 시나리오의 표시 위치는 public/samples 예시 화면의 버튼 위치와 같음
// box_2d: [ymin, xmin, ymax, xmax], 사진 크기를 0~1000으로 정규화한 좌표
// answers: 콕콕이 되물어서 사용자가 고른 답 [{ q, a }]

const CAFE_MENU = {
  아메리카노: [181, 56, 378, 339],
  카페라떼: [181, 358, 378, 642],
  바닐라라떼: [181, 661, 378, 944],
  유자차: [391, 56, 588, 339],
  녹차라떼: [391, 358, 588, 642],
  아이스티: [391, 661, 588, 944],
};
const CAFE_TEMP = { HOT: [286, 72, 428, 488], ICE: [286, 513, 428, 928] };
const PAY_BOX = { 카드: [244, 72, 338, 928], 현금: [353, 72, 447, 928], 페이: [462, 72, 556, 928] };
const PAY_TARGET = { 카드: '카드 결제', 현금: '현금 결제', 페이: '간편 결제' };

const Q_MENU = '어떤 음료로 하실 건가요?';
const Q_TEMP = '따뜻한 것과 차가운 것 중 어떤 걸로 하실 건가요?';
const Q_PAY = '어떻게 계산하실 건가요?';

const INSERT_LINE = {
  card: '카드를 화면 아래 카드 투입구에 꽂아주세요. 결제가 끝날 때까지 빼지 마세요',
  cash: '오른쪽 지폐 투입구에 돈을 넣어주세요. 거스름돈은 꼭 챙기세요',
  pay: '폰 뒷면을 오른쪽 아래 카드 단말기에 대주세요',
};

function answerFor(answers, q) {
  return answers.find((x) => x.q === q)?.a || '';
}

function payKind(text = '') {
  if (/현금/.test(text)) return '현금';
  if (/페이|간편|삼성|카카오|폰/.test(text)) return '페이';
  if (/카드/.test(text)) return '카드';
  return '';
}

const cafeSteps = (goal, answers) => {
  const said = `${goal} ${answers.map((x) => x.a).join(' ')}`;
  const menu = Object.keys(CAFE_MENU).find((m) => said.includes(m)) || (/커피/.test(goal) && /따뜻|아메리카노/.test(goal) ? '아메리카노' : '');
  const temp = /ICE|아이스|차갑|시원/i.test(said) ? 'ICE' : /HOT|따뜻|뜨거/i.test(said) ? 'HOT' : '';
  const pay = payKind(answerFor(answers, Q_PAY)) || payKind(goal);
  const insert = { 카드: 'card', 현금: 'cash', 페이: 'pay' }[pay] || 'card';
  return [
    menu
      ? { step: '메뉴 고르기', target: menu, box_2d: CAFE_MENU[menu], instruction: `${menu}를 눌러주세요` }
      : { step: '메뉴 고르기', target: '', box_2d: null, instruction: Q_MENU, choice: { question: Q_MENU, options: Object.keys(CAFE_MENU) } },
    temp
      ? { step: '옵션 고르기', target: temp, box_2d: CAFE_TEMP[temp], instruction: `${temp === 'HOT' ? 'HOT을' : 'ICE를'} 누르고, 아래쪽 담기를 눌러주세요` }
      : { step: '옵션 고르기', target: '', box_2d: null, instruction: Q_TEMP, choice: { question: Q_TEMP, options: ['HOT', 'ICE'] } },
    {
      step: '주문 확인',
      target: '결제하기',
      box_2d: [892, 508, 967, 944],
      instruction: '금액을 확인하고 오른쪽 아래 결제하기를 눌러주세요',
      payment: { kind: '결제', items: [`${menu || '아메리카노'} ${temp || 'HOT'} 1잔`], amount: '4,500원', recipient: '', warning: '' },
    },
    pay
      ? { step: '결제 방법', target: PAY_TARGET[pay], box_2d: PAY_BOX[pay], instruction: `${PAY_TARGET[pay]}를 눌러주세요` }
      : { step: '결제 방법', target: '', box_2d: null, instruction: Q_PAY, choice: { question: Q_PAY, options: ['카드', '현금', '페이'] } },
    { step: '결제하기', target: '', box_2d: null, instruction: INSERT_LINE[insert], insert },
  ];
};

const CARD = { step: '카드 결제', target: '', box_2d: null, instruction: INSERT_LINE.card, insert: 'card' };

const SCENARIOS = {
  cafe: { done: '잘하셨어요! 주문이 끝났어요', steps: cafeSteps },
  hospital: {
    done: '잘하셨어요! 수납이 끝났어요',
    steps: () => [
      { step: '업무 고르기', target: '수납', box_2d: [218, 513, 380, 928], instruction: '오른쪽 위 수납 버튼을 눌러주세요' },
      { step: '본인 확인', target: '', box_2d: null, instruction: '주민등록번호는 직접 눌러주세요. 이 화면은 저장하지 않아요', isSensitive: true },
      {
        step: '내역 확인',
        target: '수납하기',
        box_2d: [892, 508, 967, 944],
        instruction: '금액이 맞으면 오른쪽 아래 수납하기를 눌러주세요',
        payment: { kind: '결제', items: ['외래 진료비'], amount: '12,300원', recipient: '', warning: '' },
      },
      CARD,
    ],
  },
  train: {
    done: '잘하셨어요! 예매가 끝났어요',
    steps: () => [
      { step: '도착역 고르기', target: '도착역', box_2d: [250, 520, 380, 900], instruction: '오른쪽 위 도착역을 눌러주세요' },
      { step: '날짜·시간 고르기', target: '조회하기', box_2d: [780, 250, 900, 750], instruction: '날짜를 고르고 아래쪽 조회하기를 눌러주세요' },
      { step: '열차 고르기', target: '일반실', box_2d: [400, 600, 520, 900], instruction: '원하는 시간 줄의 일반실을 눌러주세요' },
      CARD,
    ],
  },
  bank: {
    done: '잘하셨어요! 이체가 끝났어요',
    steps: () => [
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

export function mockAnalyze(history = [], goal = '', answers = []) {
  const scenario = pickScenario(goal);
  const steps = scenario.steps(goal, answers);
  const index = history.length;
  if (index >= steps.length) {
    return {
      step: '완료',
      stepIndex: steps.length,
      totalSteps: steps.length,
      target: '',
      box_2d: null,
      instruction: scenario.done,
      direction: null,
      isSensitive: false,
      payment: null,
      choice: null,
      insert: null,
      done: true,
    };
  }
  return {
    stepIndex: index + 1,
    totalSteps: steps.length,
    direction: null,
    isSensitive: false,
    payment: null,
    choice: null,
    insert: null,
    done: false,
    ...steps[index],
  };
}

export function mockAsk(question = '') {
  if (/카드/.test(question)) {
    return {
      answer: '카드는 보통 키오스크 화면 아래쪽 카드 투입구에 꽂아요. 금색 칩이 앞쪽으로 가게 넣어주세요',
      target: '',
      box_2d: null,
    };
  }
  if (/현금|돈|지폐/.test(question)) {
    return { answer: '현금은 보통 화면 오른쪽 지폐 투입구에 넣어요. 거스름돈은 아래 반환구에서 챙겨주세요', target: '', box_2d: null };
  }
  return {
    answer: '체험 모드라 예시로 답해드려요. 지금은 화면에 동그라미로 표시된 버튼을 누르시면 돼요',
    target: '',
    box_2d: null,
  };
}

// "잘못 눌렀어요" 체험용: 화면마다 버튼이 달라서 위치 표시는 하지 않음
export function mockRecover() {
  return {
    step: '되돌아가기',
    stepIndex: 1,
    totalSteps: 5,
    target: '',
    box_2d: null,
    instruction: '괜찮아요. 화면에 있는 이전, 취소, X 버튼 중 하나를 눌러주세요',
    direction: null,
    isSensitive: false,
    payment: null,
    choice: null,
    insert: null,
    done: false,
  };
}

export function mockSuggest() {
  return {
    place: '카페 키오스크',
    greeting: '카페 주문 화면이에요. 무엇을 하실 건가요?',
    suggestions: ['커피 주문하기', '음료 주문하기', '쿠폰 사용하기'],
  };
}
