// POST /api/analyze
// body: {
//   image: base64 JPEG (data URL 접두어 없이),
//   goal: 하고 싶은 일, history: [{ step, instruction }],
//   question?: 말로 물어본 질문 (있으면 "물어보기" 모드),
//   lang?: 'ko' | 'en' | 'zh' | 'ja' | 'vi', mock?: boolean
// }
// 응답: 안내 모드는 README의 "AI 응답 형식", 물어보기 모드는 { answer, target, box_2d }
import { mockAnalyze, mockAsk } from './_mock.js';

const LANG_NAME = { ko: '한국어', en: '영어', zh: '중국어(간체)', ja: '일본어', vi: '베트남어' };

const COMMON_RULES = `
- 버튼 위치 box_2d는 [ymin, xmin, ymax, xmax] 형식, 사진 크기를 0~1000으로 정규화한 정수.
- target에는 버튼에 적힌 글자를 화면에 보이는 그대로 넣기.
- 비밀번호, 주민등록번호, 카드번호 같은 개인정보는 읽거나 적지 않기.
- 확실하지 않으면 추측하지 말고 직원에게 물어보라고 안내하기.
- 비난하거나 "실패", "오류" 같은 말 쓰지 않기.`;

const GUIDE_PROMPT = ({ goal, history, langName }) => `
너는 어르신이 키오스크나 앱을 혼자 쓸 수 있게 옆에서 도와주는 다정한 도우미 "콕콕"이야.
사용자가 하고 싶은 일: "${goal}"
지금까지 진행한 단계: ${history.length ? history.map((h, i) => `${i + 1}. ${h.step} - ${h.instruction}`).join(' / ') : '없음'}

첨부한 사진은 사용자가 비춘 키오스크(또는 앱) 화면이야.
지금 화면이 어떤 단계인지 판단하고, 목적을 이루기 위해 지금 눌러야 할 버튼 딱 하나를 골라.

규칙:
- instruction은 ${langName}로 쓴 쉬운 존댓말 한 문장. 버튼 위치(왼쪽 위, 아래쪽 등)와 버튼 글자를 꼭 넣기.
- step(단계 이름)은 항상 한국어로 짧게.${COMMON_RULES}
- 버튼이 사진 밖에 잘려 있거나 화면이 잘 안 보이면 target과 box_2d를 null로 하고, direction에 "up" "down" "left" "right" "closer" "farther" 중 하나를 넣고, instruction에 폰을 어떻게 움직이면 되는지 쓰기.
- 비밀번호·주민등록번호·카드번호 입력 화면이면 isSensitive를 true, box_2d는 null로 하고 직접 입력하시라고 안내하기.
- 결제 확인 화면(주문 메뉴와 금액이 보임)이나 송금 확인 화면(받는 사람과 보낼 금액이 보임)이면 payment를 채우기:
  kind는 반드시 "결제" 또는 "송금", items는 화면에 보이는 메뉴·항목 목록, amount는 화면에 적힌 금액 그대로,
  recipient는 송금일 때 받는 사람 이름, warning은 송금일 때 보이스피싱 주의 문장(${langName}).
  화면에 보이지 않는 금액이나 이름은 절대 지어내지 말고, 금액이 안 보이면 payment는 null.
- 목적이 이미 끝난 화면(주문 완료, 영수증 출력, 이체 완료 등)이면 done을 true로.

반드시 아래 JSON 하나만 출력:
{
  "step": "지금 단계 이름",
  "stepIndex": 지금 단계 번호(정수),
  "totalSteps": 예상 전체 단계 수(정수),
  "target": "누를 버튼 글자 또는 빈 문자열",
  "box_2d": [ymin, xmin, ymax, xmax] 또는 null,
  "instruction": "안내 문장",
  "direction": null,
  "isSensitive": false,
  "payment": null 또는 { "kind": "결제", "items": ["..."], "amount": "...", "recipient": "", "warning": "" },
  "done": false
}
`.trim();

const ASK_PROMPT = ({ goal, question, langName }) => `
너는 어르신이 키오스크나 앱을 혼자 쓸 수 있게 옆에서 도와주는 다정한 도우미 "콕콕"이야.
사용자가 하고 싶은 일: "${goal}"
첨부한 사진은 사용자가 지금 보고 있는 화면이야. 사용자가 이렇게 물어봤어: "${question}"

규칙:
- answer는 ${langName}로 쓴 짧고 쉬운 존댓말 1~2문장. 화면에 보이는 것을 근거로 답하기.
- 답과 관련해 누르거나 봐야 할 곳이 화면에 보이면 target과 box_2d를 채우고, 없으면 null.
- 카드 투입구처럼 화면 밖 기계 부분을 물으면 키오스크에서 보통 어디에 있는지 쉽게 설명하기.${COMMON_RULES}

반드시 아래 JSON 하나만 출력:
{ "answer": "답", "target": "글자 또는 빈 문자열", "box_2d": [ymin, xmin, ymax, xmax] 또는 null }
`.trim();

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

function normalizeGuide(r) {
  const isSensitive = Boolean(r.isSensitive);
  return {
    step: String(r.step ?? ''),
    stepIndex: Number.isFinite(Number(r.stepIndex)) ? Number(r.stepIndex) : 1,
    totalSteps: Number.isFinite(Number(r.totalSteps)) ? Number(r.totalSteps) : 4,
    target: String(r.target ?? ''),
    box_2d: isSensitive ? null : toBox(r.box_2d),
    instruction: String(r.instruction || '화면을 한 번 더 비춰주세요'),
    direction: r.direction ?? null,
    isSensitive,
    payment: normalizePayment(r.payment),
    done: Boolean(r.done),
  };
}

function normalizeAsk(r) {
  return {
    answer: String(r.answer || '잘 모르겠어요. 직원에게 한 번 물어봐 주세요'),
    target: String(r.target ?? ''),
    box_2d: toBox(r.box_2d),
  };
}

// OpenAI: 이미지 + 프롬프트 → JSON 텍스트
async function askOpenAI({ apiKey, prompt, image }) {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const aiRes = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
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
  if (!aiRes.ok) throw Object.assign(new Error('AI 응답을 받지 못했어요'), { detail: await aiRes.text() });
  const data = await aiRes.json();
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
  if (!aiRes.ok) throw Object.assign(new Error('AI 응답을 받지 못했어요'), { detail: await aiRes.text() });
  const data = await aiRes.json();
  return data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'POST만 지원해요' });
    return;
  }

  const { image, goal = '', history = [], question = '', lang = 'ko', mock = false } = req.body || {};
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const isAsk = Boolean(question);

  // 키가 하나도 없거나 체험 모드면 가짜 응답
  if (mock || (!openaiKey && !geminiKey)) {
    const base = isAsk ? mockAsk(question) : mockAnalyze(history, goal);
    res.status(200).json({ ...base, mock: true, mockReason: mock ? 'request' : 'no-key' });
    return;
  }

  if (!image) {
    res.status(400).json({ error: '사진(image)이 필요해요' });
    return;
  }

  const langName = LANG_NAME[lang] || LANG_NAME.ko;
  const prompt = isAsk ? ASK_PROMPT({ goal, question, langName }) : GUIDE_PROMPT({ goal, history, langName });

  try {
    // OpenAI 키가 있으면 OpenAI 우선, 없으면 Gemini
    const text = openaiKey
      ? await askOpenAI({ apiKey: openaiKey, prompt, image })
      : await askGemini({ apiKey: geminiKey, prompt, image });
    const parsed = JSON.parse(text);
    res.status(200).json(isAsk ? normalizeAsk(parsed) : normalizeGuide(parsed));
  } catch (err) {
    res.status(502).json({
      error: err?.message || '분석 중 문제가 생겼어요',
      detail: String(err?.detail || err).slice(0, 500),
    });
  }
}
