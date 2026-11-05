// 서버(/api/analyze) 호출
export const isMockMode =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('mock');

async function post(body) {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, mock: isMockMode }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `서버에 연결하지 못했어요 (${res.status})`);
    err.code = data.code;
    err.detail = data.detail;
    throw err;
  }
  return data;
}

// 지금 화면을 보내고 다음 행동 받기
export function analyzeScreen({ image, goal, history, lang }) {
  return post({ image, goal, history, lang });
}

// 지금 화면을 보며 사용자의 질문에 답 받기
export function askScreen({ image, goal, question, lang }) {
  return post({ image, goal, question, lang });
}

// 하고 싶은 일을 아직 안 정했을 때: 화면을 보고 할 만한 일 추천 받기
export function suggestScreen({ image, lang }) {
  return post({ image, suggest: true, lang });
}
