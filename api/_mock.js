// AI 키가 없거나 체험 모드일 때 쓰는 가짜 응답
// 말한 목적(goal)에 맞는 시나리오를 골라 단계별로 돌려줌 (금액·이름은 체험용 예시)
// 카페·병원 시나리오의 표시 위치는 public/samples 예시 화면의 버튼 위치와 같음
// box_2d: [ymin, xmin, ymax, xmax], 사진 크기를 0~1000으로 정규화한 좌표
// answers: 콕콕이 되물어서 사용자가 고른 답 [{ q, a }]

import { CAFE_MENU, findMenu, findPay, findTemp, readCafeOrder, won } from './_order.js';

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

// 되물은 질문에 대한 마지막 답 (같은 질문을 다시 물었으면 그 답들 중 마지막)
function lastAnswer(answers, word) {
  const xs = answers.filter((x) => x.q.includes(word));
  return xs.length ? xs[xs.length - 1].a : '';
}

// 알아듣지 못한 답이면 솔직하게 다시 묻기
const sorry = (said, question) => `죄송해요, "${said}"는 잘 알아듣지 못했어요. ${question}`;

const cafeSteps = (goal, answers) => {
  const o = readCafeOrder(goal, answers);
  const menuSaid = lastAnswer(answers, '음료');
  const tempSaid = lastAnswer(answers, '따뜻한');
  const paySaid = lastAnswer(answers, '계산');
  const insert = { 카드: 'card', 현금: 'cash', 페이: 'pay' }[o.pay] || 'card';
  const tempWord = o.temp === 'HOT' ? 'HOT을' : 'ICE를';
  const q = (question, options, said, check) => {
    const text = said && !check(said) ? sorry(said, question) : question;
    return { target: '', box_2d: null, instruction: text, choice: { question: text, options } };
  };
  return [
    o.menu
      ? { step: '메뉴 고르기', target: o.menu.name, box_2d: o.menu.box, instruction: `${o.menu.pos}에 있는 ${o.menu.name}를 눌러주세요` }
      : { step: '메뉴 고르기', ...q(Q_MENU, CAFE_MENU.slice(0, 6).map((m) => m.name), menuSaid, findMenu) },
    o.temp
      ? {
          step: '옵션 고르기',
          target: o.temp,
          box_2d: CAFE_TEMP[o.temp],
          instruction: o.big ? `${tempWord} 누르고, 크기는 크게를 누른 뒤 아래쪽 담기를 눌러주세요` : `${tempWord} 누르고, 아래쪽 담기를 눌러주세요`,
        }
      : { step: '옵션 고르기', ...q(Q_TEMP, ['HOT', 'ICE'], tempSaid, (x) => findTemp(x)) },
    {
      step: '주문 확인',
      target: '결제하기',
      box_2d: [892, 508, 967, 944],
      instruction: '메뉴와 금액을 확인하고 오른쪽 아래 결제하기를 눌러주세요',
      payment: {
        kind: '결제',
        items: [`${o.menu?.name || '아메리카노'} ${o.temp || 'HOT'}${o.big ? ' 크게' : ''} 1잔`],
        amount: won(o.price),
        recipient: '',
        warning: '',
      },
    },
    o.pay
      ? { step: '결제 방법', target: PAY_TARGET[o.pay], box_2d: PAY_BOX[o.pay], instruction: `${PAY_TARGET[o.pay]}를 눌러주세요` }
      : { step: '결제 방법', ...q(Q_PAY, ['카드', '현금', '페이'], paySaid, findPay) },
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

// 체험 모드에서 말로 물어보기: 지금 몇 번째 화면인지(history) 보고 답함
// 정해진 질문 밖이면 지어내지 않고 솔직하게 말함
const CANCEL_BOX = {
  cafe: [[892, 495, 967, 712], [892, 628, 967, 778], [892, 56, 967, 492], [892, 56, 967, 944], [892, 795, 967, 944]],
  hospital: [null, null, [892, 56, 967, 492], [892, 795, 967, 944]],
};

export function mockAsk(question = '', goal = '', history = [], answers = []) {
  const q = question.replace(/\s+/g, '');
  const kind = pickScenario(goal) === SCENARIOS.hospital ? 'hospital' : pickScenario(goal) === SCENARIOS.cafe ? 'cafe' : 'other';
  const index = history.length;
  const reply = (answer, target = '', box_2d = null) => ({ answer, target, box_2d });

  if (/카드/.test(q) && /어디|넣|꽂/.test(q)) {
    return reply('카드는 보통 키오스크 화면 아래쪽 카드 투입구에 꽂아요. 금색 칩이 앞쪽으로 가게 넣어주세요');
  }
  if (/현금|지폐|돈/.test(q) && /어디|넣/.test(q)) {
    return reply('현금은 보통 화면 오른쪽 지폐 투입구에 넣어요. 거스름돈은 아래 반환구에서 챙겨주세요');
  }
  if (/페이|폰|휴대폰/.test(q)) {
    return reply('삼성페이나 카카오페이를 켜고, 폰 뒷면을 오른쪽 아래 카드 단말기에 대주세요');
  }
  if (/취소|잘못|돌아가|이전|처음으로/.test(q)) {
    const box = CANCEL_BOX[kind]?.[index] || null;
    return reply(box ? '화면 아래쪽 취소(또는 이전) 버튼을 누르면 돼요' : '화면에 있는 이전, 취소, X 버튼 중 하나를 누르면 돼요', box ? '취소' : '', box);
  }
  if (kind === 'cafe') {
    const asked = findMenu(question);
    if (asked && /얼마|가격|값/.test(q)) return reply(`${asked.name}는 ${won(asked.price)}이에요`, asked.name, index === 0 ? asked.box : null);
    if (asked && /어디|있|찾/.test(q)) {
      return index === 0
        ? reply(`${asked.name}는 ${asked.pos}에 있어요`, asked.name, asked.box)
        : reply(`${asked.name}는 메뉴 화면에 있어요. 처음 화면으로 돌아가면 ${asked.pos}에서 찾을 수 있어요`);
    }
    if (/얼마|가격|금액/.test(q)) return reply(`지금 주문은 ${won(readCafeOrder(goal, answers).price)}이에요`);
  }
  if (kind === 'hospital' && /얼마|금액|진료비/.test(q)) return reply('이번 진료비는 12,300원이에요');
  // "어디 눌러요?", "이제 뭐 해요?"처럼 누를 곳을 묻는 말만 ("화장실 어디예요?"는 제외)
  if (/눌|뭐해|뭘해|뭐하|어떻게해|어떻게하|다음|모르겠/.test(q)) {
    const now = mockAnalyze(history, goal, answers);
    return reply(now.choice ? now.choice.question : now.instruction, now.target || '', now.box_2d || null);
  }
  return reply('연습 모드라 정해진 질문에만 답할 수 있어요. 가격, 어디를 누를지, 취소 방법, 카드·현금 넣는 곳을 물어봐 주세요');
}

export function mockSuggest() {
  return {
    place: '카페 키오스크',
    greeting: '카페 주문 화면이에요. 무엇을 하실 건가요?',
    suggestions: ['커피 주문하기', '음료 주문하기', '쿠폰 사용하기'],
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
