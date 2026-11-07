// 연습(체험) 모드에서 사용자가 말하거나 적은 주문을 알아듣는 도구
// "아아 큰 걸로, 카드요"처럼 한 문장에 메뉴·온도·크기·결제 방법이 섞여 있어도 알아들음
// 서버(체험 응답)와 화면(연습 화면 다시 그리기)에서 같이 사용

// 예시 카페 메뉴: 이름, 가격, 화면 속 위치(box_2d), 말로 설명할 위치
export const CAFE_MENU = [
  { name: '아메리카노', price: 4500, box: [181, 56, 378, 339], pos: '첫째 줄 왼쪽', alias: ['아메리카노', '아메', '아아', '뜨아'] },
  { name: '카페라떼', price: 5000, box: [181, 358, 378, 642], pos: '첫째 줄 가운데', alias: ['카페라떼', '카페라테', '카페 라떼'] },
  { name: '바닐라라떼', price: 5500, box: [181, 661, 378, 944], pos: '첫째 줄 오른쪽', alias: ['바닐라'] },
  { name: '유자차', price: 5000, box: [391, 56, 588, 339], pos: '둘째 줄 왼쪽', alias: ['유자'] },
  { name: '녹차라떼', price: 5500, box: [391, 358, 588, 642], pos: '둘째 줄 가운데', alias: ['녹차', '그린티'] },
  { name: '아이스티', price: 4500, box: [391, 661, 588, 944], pos: '둘째 줄 오른쪽', alias: ['아이스티', '복숭아'] },
  { name: '카푸치노', price: 5000, box: [601, 56, 798, 339], pos: '셋째 줄 왼쪽', alias: ['카푸치노'] },
  { name: '핫초코', price: 5000, box: [601, 358, 798, 642], pos: '셋째 줄 가운데', alias: ['핫초코', '초코', '코코아'] },
  { name: '레몬에이드', price: 5500, box: [601, 661, 798, 944], pos: '셋째 줄 오른쪽', alias: ['레몬', '에이드'] },
];
// 그냥 "라떼"는 카페라떼로 (바닐라·녹차라떼를 먼저 확인한 뒤)
const LATTE = /라떼|라테/;

export const won = (n) => `${n.toLocaleString('ko-KR')}원`;

const flat = (s = '') => String(s).replace(/\s+/g, '').toLowerCase();

export function findMenu(text = '') {
  const t = flat(text);
  const hit = CAFE_MENU.find((m) => m.alias.some((a) => t.includes(flat(a))));
  if (hit) return hit;
  if (LATTE.test(t)) return CAFE_MENU[1];
  return null;
}

export function findTemp(text = '', menu = null) {
  const t = flat(text);
  if (/아아|ice|아이스(?!티)|차갑|차가운|시원|찬거|찬것|얼음/.test(t)) return 'ICE';
  if (/뜨아|hot|따뜻|따듯|뜨거|뜨겁|핫(?!초코)/.test(t)) return 'HOT';
  if (menu?.name === '아이스티' || menu?.name === '레몬에이드') return 'ICE';
  return '';
}

export function findBig(text = '') {
  return /크게|큰거|큰것|큰걸|큰사이즈|라지|large|사이즈업|곱빼기/.test(flat(text));
}

export function findPay(text = '') {
  const t = flat(text);
  if (/현금|지폐|돈으로|만원/.test(t)) return '현금';
  if (/페이|간편|삼성|카카오|네이버|애플|폰으로|휴대폰|핸드폰/.test(t)) return '페이';
  if (/카드|신용|체크/.test(t)) return '카드';
  return '';
}

// 목적 + 지금까지 답한 내용 → 주문 정보
export function readCafeOrder(goal = '', answers = []) {
  const said = [goal, ...answers.map((x) => x.a)].join(' ');
  const menu = findMenu(said);
  const temp = findTemp(said, menu);
  const big = findBig(said);
  const pay = findPay(said);
  const price = menu ? menu.price + (big ? 500 : 0) : 4500;
  return { said, menu, temp, big, pay, price };
}
