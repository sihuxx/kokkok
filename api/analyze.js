// POST /api/analyze
// body: { image: base64 JPEG (data URL 접두어 없이), goal: string, history: [{ step, instruction }], mock?: boolean }
// 응답: 화면 분석 결과 JSON (README의 "AI 응답 형식" 참고)
import { mockAnalyze } from './_mock.js';

const PROMPT = ({ goal, history }) => `
너는 어르신이 키오스크나 앱을 혼자 쓸 수 있게 옆에서 도와주는 다정한 도우미 "콕콕"이야.
사용자가 하고 싶은 일: "${goal}"
지금까지 진행한 단계: ${history.length ? history.map((h, i) => `${i + 1}. ${h.step} - ${h.instruction}`).join(' / ') : '없음'}

첨부한 사진은 사용자가 폰 카메라로 비춘 키오스크(또는 앱) 화면이야.
지금 화면이 어떤 단계인지 판단하고, 목적을 이루기 위해 지금 눌러야 할 버튼 딱 하나를 골라.

규칙:
- 안내 문장(instruction)은 어르신께 하는 쉬운 존댓말 한 문장. 버튼의 위치(왼쪽 위, 아래쪽 등)와 버튼 글자를 꼭 넣기.
- target에는 버튼에 적힌 글자를 그대로 넣기.
- box_2d는 그 버튼의 위치를 [ymin, xmin, ymax, xmax] 형식, 사진 크기를 0~1000으로 정규화한 정수로.
- 버튼이 사진 밖에 잘려 있거나 화면이 잘 안 보이면 target과 box_2d를 비우고(null), direction에 "up" "down" "left" "right" "closer" "farther" 중 하나를 넣기.
- 카드 비밀번호, 주민등록번호, 카드번호 입력 화면이면 isSensitive를 true로 하고 box_2d는 null, 직접 입력하시라고 안내하기.
- 목적이 이미 끝난 화면(주문 완료, 영수증 출력 등)이면 done을 true로.
- 확실하지 않으면 추측하지 말고 "직원에게 물어보세요"라고 안내하기.
- 비난하거나 "실패", "오류" 같은 말 쓰지 않기.

반드시 아래 JSON 하나만 출력:
{
  "step": "지금 단계 이름 (예: 메뉴 고르기)",
  "stepIndex": 지금 단계 번호(정수),
  "totalSteps": 예상 전체 단계 수(정수),
  "target": "누를 버튼 글자 또는 빈 문자열",
  "box_2d": [ymin, xmin, ymax, xmax] 또는 null,
  "instruction": "안내 문장",
  "direction": null 또는 "up" | "down" | "left" | "right" | "closer" | "farther",
  "isSensitive": false,
  "done": false
}
`.trim();

function normalize(result) {
  const box = Array.isArray(result.box_2d) && result.box_2d.length === 4 ? result.box_2d.map(Number) : null;
  return {
    step: String(result.step ?? ''),
    stepIndex: Number.isFinite(Number(result.stepIndex)) ? Number(result.stepIndex) : 1,
    totalSteps: Number.isFinite(Number(result.totalSteps)) ? Number(result.totalSteps) : 4,
    target: String(result.target ?? ''),
    box_2d: result.isSensitive ? null : box,
    instruction: String(result.instruction ?? '화면을 한 번 더 비춰주세요'),
    direction: result.direction ?? null,
    isSensitive: Boolean(result.isSensitive),
    done: Boolean(result.done),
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
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: image } }],
        },
      ],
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

  const { image, goal = '', history = [], mock = false } = req.body || {};
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  // 키가 하나도 없거나 체험 모드면 가짜 응답
  if (mock || (!openaiKey && !geminiKey)) {
    res.status(200).json({ ...mockAnalyze(history, goal), mockReason: mock ? 'request' : 'no-key' });
    return;
  }

  if (!image) {
    res.status(400).json({ error: '사진(image)이 필요해요' });
    return;
  }

  const prompt = PROMPT({ goal, history });
  try {
    // OpenAI 키가 있으면 OpenAI 우선, 없으면 Gemini
    const text = openaiKey
      ? await askOpenAI({ apiKey: openaiKey, prompt, image })
      : await askGemini({ apiKey: geminiKey, prompt, image });
    res.status(200).json(normalize(JSON.parse(text)));
  } catch (err) {
    res.status(502).json({
      error: err?.message || '분석 중 문제가 생겼어요',
      detail: String(err?.detail || err).slice(0, 500),
    });
  }
}
