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
  if (!res.ok) throw new Error(data.error || '분석에 실패했어요');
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
