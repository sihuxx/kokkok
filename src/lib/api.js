// 서버(/api/analyze)에 지금 화면을 보내고 다음 행동을 받아오기
export const isMockMode =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('mock');

export async function analyzeScreen({ image, goal, history }) {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image, goal, history, mock: isMockMode }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '분석에 실패했어요');
  return data;
}
