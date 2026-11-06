// 서버(/api/analyze) 호출
import { addGrid, boxFromRegion, cropImage, regionAround } from './grid.js';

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

// 위치 찾기 2단계
// 1단계: 격자를 그린 사진을 보내 "몇 번 칸에 있는지"(cell)를 받음
// 2단계: 그 칸 주변을 확대해 잘라서 보내고, 버튼의 정확한 위치를 다시 받음
// 2단계에서 못 찾으면 틀린 곳을 짚는 것보다 낫도록 표시를 하지 않음
async function refineBox(result, image, grid, onStage) {
  if (result.mock || result.isSensitive || !result.target) return result;
  onStage?.('locate');
  const region = regionAround({ cell: result.cell, box: result.box_2d }, grid);
  if (!region) return { ...result, box_2d: null };
  try {
    const crop = await cropImage(image, region);
    const loc = await post({ image: crop, locate: result.target });
    return { ...result, box_2d: loc.found && loc.box_2d ? boxFromRegion(loc.box_2d, region) : null };
  } catch {
    return result; // 2단계가 실패하면 1단계 결과라도 사용
  }
}

async function withGrid(image) {
  try {
    return await addGrid(image);
  } catch {
    return null;
  }
}

// onStage: 기다리는 동안 보여줄 문구용 ('read' 화면 읽는 중 → 'locate' 누를 곳 찾는 중)
// answers: 콕콕이 되물어서 사용자가 고른 답 [{ q, a }] (메뉴, 결제 방법 등)

// 지금 화면을 보내고 다음 행동 받기
export async function analyzeScreen({ image, goal, history, answers = [], lang, onStage }) {
  onStage?.('read');
  if (isMockMode) return post({ image, goal, history, answers, lang });
  const g = await withGrid(image);
  const r = await post({ image: g?.base64 || image, grid: g && { cols: g.cols, rows: g.rows }, goal, history, answers, lang });
  return g ? refineBox(r, image, g, onStage) : r;
}

// 지금 화면을 보며 사용자의 질문에 답 받기
export async function askScreen({ image, goal, question, lang, onStage }) {
  onStage?.('read');
  if (isMockMode) return post({ image, goal, question, lang });
  const g = await withGrid(image);
  const r = await post({ image: g?.base64 || image, grid: g && { cols: g.cols, rows: g.rows }, goal, question, lang });
  return g ? refineBox(r, image, g, onStage) : r;
}

// 하고 싶은 일을 아직 안 정했을 때: 화면을 보고 할 만한 일 추천 받기
export function suggestScreen({ image, lang }) {
  return post({ image, suggest: true, lang });
}
