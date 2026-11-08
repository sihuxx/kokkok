// POST /api/analyze
// body: {
//   image: base64 JPEG (data URL 접두어 없이),
//   goal: 하고 싶은 일, history: [{ step, instruction }],
//   question?: 말로 물어본 질문 (있으면 "물어보기" 모드),
//   suggest?: true 면 하고 싶은 일을 아직 안 정한 상태 → 화면을 보고 할 만한 일 추천,
//   recover?: true 면 "잘못 눌렀어요" → 되돌아가는 버튼 안내,
//   lang?: 'ko' | 'en' | 'zh' | 'ja' | 'vi', mock?: boolean
// }
// 응답: 안내 모드는 README의 "AI 응답 형식", 물어보기 모드는 { answer, target, box_2d },
//       추천 모드는 { place, greeting, suggestions }
import { mockAnalyze, mockAsk, mockRecover, mockSuggest } from './_mock.js';

const LANG_NAME = { ko: '한국어', en: '영어', zh: '중국어(간체)', ja: '일본어', vi: '베트남어' };

const COMMON_RULES = `
- 버튼 위치 box_2d는 [ymin, xmin, ymax, xmax] 형식, 사진 크기를 0~1000으로 정규화한 정수.
- target에는 버튼에 적힌 글자를 화면에 보이는 그대로 넣기.
- 비밀번호, 주민등록번호, 카드번호 같은 개인정보는 읽거나 적지 않기.
- 확실하지 않으면 추측하지 말고 직원에게 물어보라고 안내하기.
- 비난하거나 "실패", "오류" 같은 말 쓰지 않기.`;

// 사진에 격자가 그려져 있을 때: 버튼이 있는 칸 이름도 받기 (위치 정확도 향상)
const gridNote = (grid) =>
  grid
    ? `
- 사진 위에 분홍색 격자와 칸 이름(A1, B2 …, 가로 ${grid.cols}칸 × 세로 ${grid.rows}칸)이 그려져 있어. 격자는 위치 확인용일 뿐 화면의 일부가 아님.
- cell에는 누를 버튼(또는 메뉴 칸)의 한가운데가 들어 있는 칸 이름을 넣기. 글자를 먼저 읽고, 그 글자가 있는 칸을 신중하게 확인하기.
- 칸 이름(A1, C3 같은 것)과 "칸"이라는 말은 cell에만 쓰고, instruction·answer에는 절대 쓰지 않기. 사용자는 격자를 볼 수 없음.`
    : '';

// 키오스크 주문 단계 매뉴얼: AI가 "지금 몇 단계인지"를 같은 기준으로 판단하게 함
const FLOW_GUIDE = `
카페·식당 키오스크는 보통 이 순서로 진행돼. step에는 아래 단계 이름을 그대로 쓰고, 지금 화면이 어느 단계인지 이 순서로 판단해.
1. 시작: "주문하기", "화면을 터치하세요", 매장/포장 고르기가 먼저 나오는 첫 화면
2. 메뉴 분류: 원하는 메뉴가 안 보여서 위쪽 탭(커피·음료·디저트 등)을 바꿔야 할 때만
3. 메뉴 고르기: 메뉴 사진·이름·가격이 줄지어 있는 화면
4. 옵션 고르기: 온도(HOT/ICE), 크기, 샷 추가 등을 고르는 창. 필요한 것만 고르고 "담기"·"확인"·"주문 담기"
5. 주문 확인: 고른 메뉴와 금액이 보이고 "결제하기"·"주문하기"를 누르는 단계
6. 매장·포장: "매장에서 먹어요 / 포장해요"
7. 결제 방법: 카드·현금·페이 고르기
8. 결제하기: 카드를 꽂거나 폰을 대는 화면
9. 완료: 주문 번호, 영수증, "주문이 완료되었습니다"
- 키오스크마다 순서가 조금 다를 수 있으니 화면에 보이는 것을 우선으로 판단하기.
- 병원·기차·은행 등 다른 화면이면 그 화면에 맞는 짧은 단계 이름을 쓰기.
- 이미 끝낸 단계(지금까지 진행한 단계)는 다시 안내하지 말기.
- totalSteps는 카페·식당이면 보통 5, 이미 지난 단계 수보다 작게 쓰지 않기.`;

const GUIDE_PROMPT = ({ goal, history, answers, langName, grid }) => `
너는 어르신이 키오스크나 앱을 혼자 쓸 수 있게 옆에서 도와주는 다정한 도우미 "콕콕"이야.
사용자가 하고 싶은 일: "${goal}"
지금까지 진행한 단계: ${history.length ? history.map((h, i) => `${i + 1}. ${h.step} - ${h.instruction}`).join(' / ') : '없음'}
사용자가 이미 답한 내용: ${answers.length ? answers.map((a) => `"${a.q}" → "${a.a}"`).join(' / ') : '없음'}

첨부한 사진은 사용자가 비춘 키오스크(또는 앱) 화면이야.
지금 화면이 어떤 단계인지 판단하고, 목적을 이루기 위해 지금 눌러야 할 버튼 딱 하나를 골라.
${FLOW_GUIDE}

규칙:
- instruction은 ${langName}로 쓴 쉬운 존댓말 한 문장. "화면 위치 + 버튼 글자 + 눌러주세요" 순서로.
  위치는 사람이 보는 말로: "위쪽 메뉴 줄의", "첫째 줄 왼쪽에서 두 번째", "오른쪽 아래" 등. 예: "첫째 줄 왼쪽에서 두 번째에 있는 (ICE)아메리카노를 눌러주세요"
  target에 넣은 글자를 instruction에도 똑같이 넣기 (화면에서 강조 표시됨).
- step(단계 이름)은 항상 한국어로 짧게.${COMMON_RULES}${gridNote(grid)}
- 못 찾으면 솔직하게: 버튼 글자를 사진에서 직접 읽어서 확인한 경우에만 target·box_2d를 채우기.
  읽을 수 없거나 확신이 없으면 절대 위치를 지어내지 말고 notFound에 이유를 넣고, target은 빈 문자열, box_2d는 null.
  "blurry": 화면이 흐리거나 빛 반사·너무 멀어서 글자를 읽을 수 없음
  "not_screen": 키오스크나 앱 화면이 아님 (벽, 사람, 바닥 등)
  "no_button": 화면은 읽히지만 목적에 맞는 버튼이 이 화면에 없음 (다른 화면이거나 메뉴에 없음)
  "cut_off": 버튼이 사진 밖에 잘린 것 같음. 이때는 direction에 "up" "down" "left" "right" "closer" "farther" 중 하나도 넣기
  instruction은 무엇을 못 찾았는지 솔직하게 말하고 어떻게 하면 되는지 알려주는 한 문장
  (예: "죄송해요, 이 화면에서는 콜라 버튼을 찾지 못했어요. 음료 메뉴 화면인지 확인해주세요").
- 비밀번호·주민등록번호·카드번호 입력 화면이면 isSensitive를 true, box_2d는 null로 하고 직접 입력하시라고 안내하기.
- 결제 확인 화면(주문 메뉴와 금액이 보임)이나 송금 확인 화면(받는 사람과 보낼 금액이 보임)이면 payment를 채우기:
  kind는 반드시 "결제" 또는 "송금", items는 화면에 보이는 메뉴·항목 목록, amount는 화면에 적힌 금액 그대로,
  recipient는 송금일 때 받는 사람 이름, warning은 송금일 때 보이스피싱 주의 문장(${langName}).
  화면에 보이지 않는 금액이나 이름은 절대 지어내지 말고, 금액이 안 보이면 payment는 null.
- 목적이 이미 끝난 화면(주문 완료, 영수증 출력, 이체 완료 등)이면 done을 true로.
- 메뉴 되묻기(가장 중요): 메뉴를 고르는 화면인데 목적과 이미 답한 내용에 구체적인 메뉴 이름이 없으면,
  절대 메뉴를 마음대로 고르지 말고 choice로 "어떤 메뉴로 하실 건가요?"라고 물어보기.
  "카페 가고 싶다", "음료 주문", "커피 마시고 싶어", "아무거나" 는 구체적인 메뉴가 아님.
  options는 지금 화면에 보이는 메뉴 이름을 글자 그대로(예: "(ICE)아메리카노") 최대 6개.
- 메뉴 이름이 비슷한 게 여러 개면(예: "(ICE)아메리카노"와 "(ICE)헤이즐넛아메리카노") 사용자가 말한 이름과 글자가 가장 정확히 같은 것 하나만 고르기.
  메뉴 이름에 HOT/ICE가 나뉘어 있는데 사용자가 온도를 말하지 않았으면 온도를 choice로 물어보기.
- 원하는 메뉴가 지금 화면에 없고 위쪽 메뉴 분류 탭(커피, 음료, 디저트 등)이 보이면, 그 메뉴가 있을 탭을 먼저 짚기 (step은 "메뉴 분류").
  이미 그 탭이 선택된 상태면 탭을 다시 누르라고 하지 말기. 메뉴를 고르는 단계에서 탭 이름을 target으로 고르지 말기.
- 되묻기(choice): 이 화면에서 버튼을 고르려면 사용자의 선택이 필요한데 목적과 이미 답한 내용만으로 정할 수 없으면,
  마음대로 고르지 말고 choice를 채우기. 예: 어떤 메뉴인지, 따뜻한 것·차가운 것, 크기, 몇 장인지, 어느 역인지.
  question은 ${langName}로 쓴 짧은 존댓말 질문, options는 화면에 보이는 선택지 글자 그대로 2~6개.
  이때 target은 빈 문자열, box_2d는 null, instruction은 question과 같은 문장.
  이미 답한 질문은 다시 묻지 말고, 목적에 이미 나와 있으면(예: "따뜻한 아메리카노") 묻지 말기.
- 결제 방법을 고르는 화면(카드·현금·간편결제 등)인데 사용자가 결제 방법을 아직 답하지 않았으면 반드시 choice로 물어보기.
  question은 "어떻게 계산하실 건가요?", options는 화면에 있는 방법 중에서 (예: "카드", "현금", "페이").
  사용자가 고른 방법이 있으면 그 버튼을 짚어주기.
- 카드·현금을 넣거나 폰을 대야 하는 화면(예: "카드를 넣어주세요", "결제를 진행해주세요")이면 insert를 채우기:
  사용자가 고른 결제 방법에 따라 "card"(카드 꽂기), "cash"(현금 넣기), "pay"(폰을 단말기에 대기) 중 하나.
  고른 방법을 모르면 화면 안내를 따르고, 그래도 모르면 "card".
  instruction에는 넣는 곳을 쉽게 설명하기 (예: "카드를 화면 아래 카드 투입구에 꽂아주세요. 결제가 끝날 때까지 빼지 마세요").
  사진에 투입구나 단말기가 보이면 target·box_2d로 그곳을 짚고, 안 보이면 insertHint에 키오스크에서 보통 있는 위치를 짧게 쓰기.

반드시 아래 JSON 하나만 출력:
{
  "step": "지금 단계 이름",
  "stepIndex": 지금 단계 번호(정수),
  "totalSteps": 예상 전체 단계 수(정수),
  "target": "누를 버튼 글자 또는 빈 문자열",
  "cell": "버튼이 있는 칸 이름(격자가 있을 때) 또는 빈 문자열",
  "box_2d": [ymin, xmin, ymax, xmax] 또는 null,
  "instruction": "안내 문장",
  "direction": null,
  "isSensitive": false,
  "payment": null 또는 { "kind": "결제", "items": ["..."], "amount": "...", "recipient": "", "warning": "" },
  "choice": null 또는 { "question": "되묻는 질문", "options": ["선택지", "..."] },
  "insert": null 또는 "card" 또는 "cash" 또는 "pay",
  "insertHint": "",
  "notFound": null 또는 "blurry" 또는 "not_screen" 또는 "no_button" 또는 "cut_off",
  "done": false
}
`.trim();

// "잘못 눌렀어요": 엉뚱한 버튼을 눌러서 원하지 않는 화면이 나온 상태 → 되돌아가는 버튼 하나 짚기
const RECOVER_PROMPT = ({ goal, history, answers, langName, grid }) => `
너는 어르신이 키오스크나 앱을 혼자 쓸 수 있게 옆에서 도와주는 다정한 도우미 "콕콕"이야.
사용자가 하고 싶은 일: "${goal}"
지금까지 진행한 단계: ${history.length ? history.map((h, i) => `${i + 1}. ${h.step} - ${h.instruction}`).join(' / ') : '없음'}
사용자가 이미 답한 내용: ${answers.length ? answers.map((a) => `"${a.q}" → "${a.a}"`).join(' / ') : '없음'}

사용자가 버튼을 잘못 눌러서, 첨부한 사진처럼 원하지 않는 화면이 나왔어.
하고 싶은 일로 돌아가려면 지금 눌러야 할 버튼 딱 하나를 골라.

되돌아가는 방법 고르는 순서 (앞에 있는 것일수록 먼저):
1. 팝업·옵션 창이 떠 있으면: "닫기", "X", "취소", "아니오"
2. 원하지 않은 메뉴가 장바구니(담은 메뉴)에 들어가 있으면: 그 메뉴 줄의 "X"·"삭제"·"-" 버튼
3. 다른 화면으로 넘어갔으면: "이전", "뒤로", "<" 버튼
4. 위 방법이 없을 때만: "처음으로", "홈" (지금까지 고른 것이 지워질 수 있으니 instruction에 그렇게 말해주기)
- 지금 화면이 사실은 하고 싶은 일에 맞는 화면이면(잘못 누른 게 아니면), 되돌아가지 말고 원래 하던 대로 다음에 누를 버튼을 짚기.
- instruction은 ${langName}로 쓴 쉬운 존댓말. "괜찮아요."로 시작하고, 위치 + 버튼 글자 + 눌러주세요.
  예: "괜찮아요. 오른쪽 위 X를 눌러서 창을 닫아주세요"
- step은 "되돌아가기" (잘못 누른 게 아니면 원래 단계 이름).${COMMON_RULES}${gridNote(grid)}
- 확실한 버튼이 없으면 target은 빈 문자열, box_2d는 null, notFound는 "no_button", instruction은 직원에게 도움을 청하라는 안내.

반드시 아래 JSON 하나만 출력:
{
  "step": "되돌아가기",
  "stepIndex": 1,
  "totalSteps": 5,
  "target": "누를 버튼 글자 또는 빈 문자열",
  "cell": "버튼이 있는 칸 이름(격자가 있을 때) 또는 빈 문자열",
  "box_2d": [ymin, xmin, ymax, xmax] 또는 null,
  "instruction": "안내 문장",
  "direction": null,
  "isSensitive": false,
  "payment": null,
  "choice": null,
  "insert": null,
  "insertHint": "",
  "notFound": null,
  "done": false
}
`.trim();

const ASK_PROMPT = ({ goal, question, langName, grid }) => `
너는 어르신이 키오스크나 앱을 혼자 쓸 수 있게 옆에서 도와주는 다정한 도우미 "콕콕"이야.
사용자가 하고 싶은 일: "${goal}"
첨부한 사진은 사용자가 지금 보고 있는 화면이야. 사용자가 이렇게 물어봤어: "${question}"

규칙:
- answer는 ${langName}로 쓴 짧고 쉬운 존댓말 1~2문장. 화면에 보이는 것을 근거로 답하기.
- 화면에서 확인할 수 없는 건 지어내지 말고 "화면에서 찾지 못했어요"라고 솔직하게 말하기. 이때 box_2d는 null.
- 답과 관련해 누르거나 봐야 할 곳이 화면에 보이면 target과 box_2d를 채우고, 없으면 null.
- 카드 투입구처럼 화면 밖 기계 부분을 물으면 키오스크에서 보통 어디에 있는지 쉽게 설명하기.
- 메뉴를 묻는 질문이면 그 메뉴 이름이 적힌 칸을 짚고, 화면에서 어디쯤인지 사람이 보는 말로 말해주기 (예: "둘째 줄 오른쪽 끝에 있어요").
- 비슷한 이름의 메뉴가 여러 개면 질문한 이름과 글자가 가장 정확히 같은 것 하나만 짚기. 그 메뉴가 화면에 없으면 box_2d는 null.
- target에는 짚은 버튼 글자를 화면에 보이는 그대로 넣기.${COMMON_RULES}${gridNote(grid)}

반드시 아래 JSON 하나만 출력:
{ "answer": "답", "target": "글자 또는 빈 문자열", "cell": "칸 이름 또는 빈 문자열", "box_2d": [ymin, xmin, ymax, xmax] 또는 null }
`.trim();

// 2단계: 확대해서 잘라낸 사진에서 버튼 정확한 위치 찾기
const LOCATE_PROMPT = ({ target, grid }) => `
첨부한 사진은 키오스크(또는 앱) 화면의 일부를 확대한 거야.
이 사진에서 "${target}" 글자가 적힌 버튼(또는 메뉴 칸)을 찾아.
- 먼저 사진 속 글자들을 읽고, "${target}"과 글자가 정확히 같거나 거의 같은 것만 고르기.
  비슷한 다른 메뉴(예: "아메리카노"와 "헤이즐넛아메리카노")나 위쪽 분류 탭(커피, 음료 등)과 헷갈리지 않기.
- read에는 네가 고른 버튼에서 실제로 읽은 글자를 그대로 쓰기.
- 메뉴 칸이면 그림·이름·가격을 포함한 칸 전체를 감싸는 상자로.${grid ? `
- 사진 위에 분홍색 격자와 칸 이름(가로 ${grid.cols}칸 × 세로 ${grid.rows}칸)이 그려져 있어. 격자는 위치 확인용일 뿐 화면의 일부가 아님.
- cells에는 그 버튼(메뉴 칸)이 걸쳐 있는 칸 이름을 모두 (1~6개).` : ''}
- box_2d는 [ymin, xmin, ymax, xmax], 이 사진 크기를 0~1000으로 정규화한 정수.
- 이 사진에 없거나 글자를 읽을 수 없으면 found를 false, box_2d를 null.

반드시 아래 JSON 하나만 출력:
{ "found": true, "read": "읽은 글자", "cells": ["칸 이름"], "box_2d": [ymin, xmin, ymax, xmax] }
`.trim();

// 글자 비교용: 띄어쓰기·괄호·기호 빼고 소문자로
const squash = (t) => String(t || '').toLowerCase().replace(/[^0-9a-z가-힣]/g, '');

// 2단계에서 읽은 글자가 찾던 버튼 글자와 같은지 (다른 메뉴·탭을 짚는 것 막기)
function sameLabel(read, target) {
  const a = squash(read);
  const b = squash(target);
  if (!a || !b) return true; // 읽은 글자가 없으면 판단 보류
  if (a === b) return true;
  // 온도 표시만 다르면 같은 메뉴로 봄 ("(ICE)아메리카노" ↔ "아메리카노")
  const noTemp = (t) => t.replace(/^(hot|ice|iced|아이스|핫)|(hot|ice|iced)$/g, '');
  if (noTemp(a) && noTemp(a) === noTemp(b)) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  // 한쪽이 다른 쪽에 포함되면, 길이 차이가 작을 때만 같은 버튼으로 봄
  // ("아메리카노" ⊂ "헤이즐넛아메리카노" 는 다른 메뉴)
  return long.includes(short) && short.length / long.length >= 0.75;
}

// 안내 문장에서 격자 칸 이름 지우기 (사용자는 격자를 못 봄)
function stripCells(text) {
  return String(text || '')
    .replace(/\s*\(\s*[A-J]\d{1,2}\s*\)/g, '')
    .replace(/[A-J]\d{1,2}\s*칸/g, '표시한 곳')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const SUGGEST_PROMPT = ({ langName }) => `
너는 어르신이 키오스크나 앱을 혼자 쓸 수 있게 옆에서 도와주는 다정한 도우미 "콕콕"이야.
첨부한 사진은 사용자가 비춘 키오스크(또는 앱) 화면이야. 사용자는 아직 하고 싶은 일을 말하지 않았어.
이 화면이 어떤 곳의 무슨 화면인지 알아보고, 이 화면에서 사용자가 할 법한 일 3가지를 골라.

규칙:
- place는 한국어로 짧게 (예: "영화관 매점 키오스크", "병원 수납 키오스크", "은행 앱").
- greeting은 ${langName}로 쓴 존댓말 한 문장 (예: "영화관 매점 화면이에요. 무엇을 하실 건가요?").
- suggestions는 ${langName}로 쓴 짧은 할 일 3개 (예: "음료 주문하기"). 화면에 보이는 메뉴·버튼을 근거로.
- 비밀번호, 주민등록번호, 카드번호 같은 개인정보는 읽거나 적지 않기.
- 키오스크나 앱 화면이 아니거나 잘 안 보이면 place는 빈 문자열, suggestions는 빈 배열,
  greeting은 "화면이 잘 안 보여요. 키오스크 화면을 가까이 비춰주세요"(${langName}).

반드시 아래 JSON 하나만 출력:
{ "place": "...", "greeting": "...", "suggestions": ["...", "...", "..."] }
`.trim();

function normalizeSuggest(r) {
  return {
    place: String(r.place || ''),
    greeting: String(r.greeting || '무엇을 하실 건가요?'),
    suggestions: Array.isArray(r.suggestions) ? r.suggestions.map(String).filter(Boolean).slice(0, 4) : [],
  };
}

// AI 서버 오류를 사람이 알아듣는 말로 바꾸기
function explainError(status, detail = '') {
  if (status === 401) return 'API 키가 올바르지 않아요 (.env의 API 키 확인)';
  if (status === 402) return '크레딧이 부족하거나 키의 사용 한도를 넘었어요 (무료 모델인지, Credit limit 확인)';
  if (status === 429) {
    return /quota|billing|credit/i.test(detail)
      ? 'AI 크레딧이 부족해요 (OpenAI 사이트 Billing에서 크레딧 확인)'
      : '무료 사용 한도(분당·하루 요청 수)를 넘었어요. 잠시 후 다시 해주세요';
  }
  if (status === 404 || /model_not_found|does not exist|No endpoints found/i.test(detail)) return 'AI 모델 이름을 찾을 수 없어요 (.env의 모델 이름 확인)';
  if (status === 400) return 'AI가 요청을 읽지 못했어요 (사진 형식·크기 확인)';
  if (status >= 500) return 'AI 서버에 잠깐 문제가 있어요. 잠시 후 다시 해주세요';
  return 'AI 응답을 받지 못했어요';
}

function toBox(value) {
  return Array.isArray(value) && value.length === 4 && value.every((n) => Number.isFinite(Number(n)))
    ? value.map(Number)
    : null;
}

function normalizePayment(p) {
  if (!p || typeof p !== 'object' || !p.amount) return null;
  return {
    kind: p.kind === '송금' ? '송금' : '결제',
    items: Array.isArray(p.items) ? p.items.map(String).slice(0, 6) : [],
    amount: String(p.amount),
    recipient: p.recipient ? String(p.recipient) : '',
    warning: p.warning ? String(p.warning) : '',
  };
}

function normalizeChoice(c) {
  if (!c || typeof c !== 'object' || !c.question) return null;
  const options = Array.isArray(c.options) ? [...new Set(c.options.map((o) => String(o).trim()).filter(Boolean))].slice(0, 6) : [];
  return options.length >= 2 ? { question: stripCells(c.question), options } : null;
}

function normalizeGuide(r) {
  const isSensitive = Boolean(r.isSensitive);
  const notFound = ['blurry', 'not_screen', 'no_button', 'cut_off'].includes(r.notFound) ? r.notFound : null;
  const choice = notFound ? null : normalizeChoice(r.choice);
  const insert = ['card', 'cash', 'pay'].includes(r.insert) ? r.insert : null;
  return {
    step: String(r.step ?? ''),
    stepIndex: Number.isFinite(Number(r.stepIndex)) ? Number(r.stepIndex) : 1,
    totalSteps: Number.isFinite(Number(r.totalSteps)) ? Number(r.totalSteps) : 4,
    target: choice || notFound ? '' : String(r.target ?? ''),
    cell: choice || notFound ? '' : toCell(r.cell),
    box_2d: isSensitive || choice || notFound ? null : toBox(r.box_2d),
    instruction: stripCells((choice && choice.question) || r.instruction || '화면을 한 번 더 비춰주세요'),
    direction: r.direction ?? null,
    isSensitive,
    payment: normalizePayment(r.payment),
    choice,
    insert,
    insertHint: insert && r.insertHint ? String(r.insertHint) : '',
    notFound,
    done: Boolean(r.done),
  };
}

function normalizeLocate(r, target) {
  const box = toBox(r.box_2d);
  const cells = Array.isArray(r.cells) ? r.cells.map(toCell).filter(Boolean).slice(0, 8) : [];
  const read = String(r.read || '');
  const found = Boolean(r.found) && (Boolean(box) || cells.length > 0) && sameLabel(read, target);
  return { found, read, cells: found ? cells : [], box_2d: found ? box : null };
}

function normalizeAsk(r) {
  return {
    answer: stripCells(r.answer || '잘 모르겠어요. 직원에게 한 번 물어봐 주세요'),
    target: String(r.target ?? ''),
    cell: toCell(r.cell),
    box_2d: toBox(r.box_2d),
  };
}

function toCell(value) {
  const m = /^([A-J])\s*(\d{1,2})$/i.exec(String(value || '').trim());
  return m ? `${m[1].toUpperCase()}${m[2]}` : '';
}

// OpenAI 방식(OpenAI · OpenRouter 공용): 이미지 + 프롬프트 → JSON 텍스트
const PROVIDERS = {
  openai: {
    url: 'https://api.openai.com/v1/chat/completions',
    key: () => process.env.OPENAI_API_KEY,
    model: () => process.env.OPENAI_MODEL || 'gpt-4o-mini',
    headers: {},
  },
  openrouter: {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    key: () => process.env.OPENROUTER_API_KEY,
    // openrouter/free: 이미지 입력을 지원하는 무료 모델을 자동으로 골라줌
    model: () => process.env.OPENROUTER_MODEL || 'openrouter/free',
    headers: { 'X-Title': 'kokkok' },
  },
};

async function askOpenAICompatible({ provider, prompt, image }) {
  const p = PROVIDERS[provider];
  const model = p.model();
  const aiRes = await fetch(p.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.key()}`, ...p.headers },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, detail: 'high' } },
          ],
        },
      ],
    }),
  });
  if (!aiRes.ok) {
    const detail = await aiRes.text();
    throw Object.assign(new Error(explainError(aiRes.status, detail)), { status: aiRes.status, detail });
  }
  const data = await aiRes.json();
  // OpenRouter 는 200 응답 안에 오류를 담아 보내기도 함
  if (data?.error) {
    const code = Number(data.error.code) || 502;
    throw Object.assign(new Error(explainError(code, JSON.stringify(data.error))), { status: code, detail: JSON.stringify(data.error) });
  }
  return data?.choices?.[0]?.message?.content || '{}';
}

// Gemini: 이미지 + 프롬프트 → JSON 텍스트
async function askGemini({ apiKey, prompt, image }) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const aiRes = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: image } }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
    }),
  });
  if (!aiRes.ok) {
    const detail = await aiRes.text();
    throw Object.assign(new Error(explainError(aiRes.status, detail)), { status: aiRes.status, detail });
  }
  const data = await aiRes.json();
  return data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
}

// 쓸 AI 고르기: .env 의 AI_PROVIDER 가 있으면 그것, 없으면 키가 있는 순서대로
function pickProvider() {
  const has = {
    openai: Boolean(process.env.OPENAI_API_KEY),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY),
  };
  const wanted = (process.env.AI_PROVIDER || '').toLowerCase();
  if (wanted && has[wanted]) return wanted;
  return ['openai', 'openrouter', 'gemini'].find((k) => has[k]) || null;
}

async function handle(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST만 지원해요' });
    return;
  }

  const { image, goal = '', history: rawHistory = [], answers: rawAnswers = [], question = '', suggest = false, recover = false, locate = '', grid = null, lang = 'ko', mock = false } = req.body || {};
  const provider = pickProvider();
  // 이상한 값이 와도 멈추지 않게 정리 (빈 칸·문자열이 아닌 값 제거)
  const history = (Array.isArray(rawHistory) ? rawHistory : [])
    .filter((h) => h && typeof h === 'object')
    .slice(-12)
    .map((h) => ({ step: String(h.step ?? '').slice(0, 60), instruction: String(h.instruction ?? '').slice(0, 200) }));
  const answers = (Array.isArray(rawAnswers) ? rawAnswers : [])
    .filter((x) => x && x.q && x.a)
    .slice(0, 10)
    .map((x) => ({ q: String(x.q).slice(0, 80), a: String(x.a).slice(0, 80) }));
  const isLocate = Boolean(locate);
  const isAsk = Boolean(question) && !isLocate;
  const isSuggest = Boolean(suggest) && !isAsk;
  const isRecover = Boolean(recover) && !isLocate && !isAsk && !isSuggest;

  // 키가 하나도 없거나 체험 모드면 가짜 응답
  if (mock || !provider) {
    if (isLocate) {
      res.status(200).json({ found: false, box_2d: null, mock: true });
      return;
    }
    const base = isSuggest ? mockSuggest() : isAsk ? mockAsk(question, goal, history, answers) : isRecover ? mockRecover() : mockAnalyze(history, goal, answers);
    res.status(200).json({ ...base, mock: true, mockReason: mock ? 'request' : 'no-key' });
    return;
  }

  if (!image) {
    res.status(400).json({ error: '사진(image)이 필요해요' });
    return;
  }

  try {
    const langName = LANG_NAME[lang] || LANG_NAME.ko;
    const g = grid && Number(grid.cols) > 0 && Number(grid.rows) > 0 ? { cols: Number(grid.cols), rows: Number(grid.rows) } : null;
    const prompt = isLocate
      ? LOCATE_PROMPT({ target: String(locate).slice(0, 60), grid: g })
      : isSuggest
      ? SUGGEST_PROMPT({ langName })
      : isAsk
        ? ASK_PROMPT({ goal, question, langName, grid: g })
        : isRecover
        ? RECOVER_PROMPT({ goal, history, answers, langName, grid: g })
        : GUIDE_PROMPT({ goal, history, answers, langName, grid: g });
    const text =
      provider === 'gemini'
        ? await askGemini({ apiKey: process.env.GEMINI_API_KEY, prompt, image })
        : await askOpenAICompatible({ provider, prompt, image });
    let parsed;
    try {
      parsed = JSON.parse(text.replace(/^```(json)?|```$/g, '').trim());
    } catch {
      throw Object.assign(new Error('AI 답을 읽지 못했어요. 다시 해주세요'), { detail: text.slice(0, 300) });
    }
    res.status(200).json(isLocate ? normalizeLocate(parsed, locate) : isSuggest ? normalizeSuggest(parsed) : isAsk ? normalizeAsk(parsed) : normalizeGuide(parsed));
  } catch (err) {
    // 터미널(또는 Vercel 로그)에서 원인 확인용
    console.error('[콕콕 AI 오류]', err?.status || '', err?.message, String(err?.detail || '').slice(0, 300));
    res.status(502).json({
      error: err?.message || '분석 중 문제가 생겼어요',
      code: err?.status || null,
      detail: String(err?.detail || err).slice(0, 500),
    });
  }
}

// 어떤 예상 못 한 오류가 나도 서버가 멈추지 않고, 화면에 원인을 보여줄 수 있게
export default async function handler(req, res) {
  try {
    await handle(req, res);
  } catch (err) {
    console.error('[콕콕 서버 오류]', err?.stack || err);
    if (!res.headersSent) {
      res.status(500).json({ error: '서버에서 문제가 생겼어요. 잠시 후 다시 해주세요', code: 500, detail: String(err?.message || err).slice(0, 300) });
    }
  }
}
