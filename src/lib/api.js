// 서버(/api/analyze) 호출
import { addGrid, boxFromRegion, cellCenter, cellsToBox, cropImage, regionAround } from './grid.js';

export const isMockMode =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('mock');

// 인터넷이 느리거나 끊겼을 때 무한정 기다리지 않게
const TIMEOUT_MS = 25000;

async function post(body) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw Object.assign(new Error('인터넷이 연결되어 있지 않아요. 와이파이나 데이터를 확인해주세요'), { code: 'offline' });
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, mock: Boolean(body.mock) || isMockMode }),
      signal: ctrl.signal,
    });
  } catch (e) {
    const timeout = e?.name === 'AbortError';
    throw Object.assign(
      new Error(timeout ? '인터넷이 느려서 답을 받지 못했어요. 다시 해볼까요?' : '서버에 연결하지 못했어요. 인터넷을 확인해주세요'),
      { code: timeout ? 'timeout' : 'network' },
    );
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `서버에 연결하지 못했어요 (${res.status})`);
    err.code = data.code;
    err.detail = data.detail;
    throw err;
  }
  return data;
}

// 상자 한가운데 (0~1 비율)
const centerOf = ([y0, x0, y1, x1]) => ({ x: (x0 + x1) / 2000, y: (y0 + y1) / 2000 });
const inside = (pt, [y0, x0, y1, x1]) => pt.x * 1000 >= x0 && pt.x * 1000 <= x1 && pt.y * 1000 >= y0 && pt.y * 1000 <= y1;

// 확대 사진에서 받은 답 → 확대 사진 기준 상자
// 세밀한 격자 칸(cells)이 가장 믿을 만함. AI가 준 box_2d 는 그 칸 범위 안에 있을 때만 더 정밀한 값으로 사용
function pickLocateBox(loc, fine) {
  const byCells = cellsToBox(loc.cells, fine);
  const byBox = loc.box_2d;
  if (byCells && byBox) return inside(centerOf(byBox), byCells) ? byBox : byCells;
  return byCells || byBox || null;
}

// 1단계에서 고른 칸과 너무 먼 곳이면(옆 칸 넘어) 다른 버튼을 짚은 것으로 보고 버림
function nearFirstCell(box, cell, grid) {
  const c = cellCenter(cell, grid);
  if (!c) return true;
  const p = centerOf(box);
  return Math.abs(p.x - c.x) <= c.w * 1.2 && Math.abs(p.y - c.y) <= c.h * 1.2;
}

// 위치 찾기 2단계
// 1단계: 격자를 그린 사진을 보내 "몇 번 칸에 있는지"(cell)를 받음
// 2단계: 그 칸 주변을 확대해 자르고, 더 촘촘한 격자를 그려서 버튼이 걸친 칸들 + 읽은 글자를 다시 받음
//        읽은 글자가 다르거나(다른 메뉴·탭), 1단계 칸과 너무 멀면 버림
// 못 찾으면 표시하지 않고 locateFailed 로 "위치를 못 찾았다"고 알림
// 대략 위치: 1단계에서 고른 칸 하나 (정확한 위치를 찾는 동안 먼저 보여주고, 못 찾으면 "이 근처"로 남김)
// 칸 하나는 버튼보다 작을 때가 많아서, 한가운데를 기준으로 조금 넓혀서 "이 근처"로 보여줌
function roughBoxOf(result, grid) {
  if (!result.target || result.isSensitive || !result.cell) return null;
  const box = cellsToBox([result.cell], grid);
  if (!box) return null;
  const [y0, x0, y1, x1] = box;
  const padY = (y1 - y0) * 0.3;
  const padX = (x1 - x0) * 0.3;
  const clamp = (v) => Math.round(Math.min(1000, Math.max(0, v)));
  return [clamp(y0 - padY), clamp(x0 - padX), clamp(y1 + padY), clamp(x1 + padX)];
}

async function refineBox(result, image, grid, onStage, onRough) {
  if (result.mock || result.isSensitive || !result.target) return result;
  const roughBox = roughBoxOf(result, grid);
  if (roughBox) onRough?.(roughBox);
  onStage?.('locate');
  const region = regionAround({ cell: result.cell, box: result.box_2d }, grid);
  if (!region) return { ...result, box_2d: null, roughBox, locateFailed: true };
  try {
    const crop = await cropImage(image, region);
    const fine = await withGrid(crop, { short: 8 });
    const loc = await post({
      image: fine?.base64 || crop,
      grid: fine && { cols: fine.cols, rows: fine.rows },
      locate: result.target,
    });
    const local = loc.found ? pickLocateBox(loc, fine || { cols: 1, rows: 1 }) : null;
    const box = local && boxFromRegion(local, region);
    if (box && nearFirstCell(box, result.cell, grid)) return { ...result, box_2d: box };
    // 확대해서도 못 찾음 → 정확한 자리는 짚지 않고, 대략 위치(칸)만 "이 근처"로 보여줌
    return { ...result, box_2d: null, roughBox, locateFailed: true };
  } catch {
    // 2단계 연결이 실패해도 대략 위치는 보여줌
    return { ...result, box_2d: null, roughBox, locateFailed: true };
  }
}

async function withGrid(image, options) {
  try {
    return await addGrid(image, options);
  } catch {
    return null;
  }
}

// onStage: 기다리는 동안 보여줄 문구용 ('read' 화면 읽는 중 → 'locate' 누를 곳 찾는 중)
// answers: 콕콕이 되물어서 사용자가 고른 답 [{ q, a }] (메뉴, 결제 방법 등)

// 지금 화면을 보내고 다음 행동 받기
// mock: true 면 예시 응답 사용 (예시로 체험해보기처럼 결과가 항상 같아야 할 때)
// recover: true 면 "잘못 눌렀어요" → 되돌아가는 버튼 안내
// onRough: 정확한 위치를 찾는 동안 먼저 보여줄 대략 위치(box_2d)를 받음
export async function analyzeScreen({ image, goal, history, answers = [], lang, onStage, onRough, mock = false, recover = false }) {
  onStage?.('read');
  if (isMockMode || mock) return post({ image, goal, history, answers, lang, mock, recover });
  const g = await withGrid(image);
  const r = await post({ image: g?.base64 || image, grid: g && { cols: g.cols, rows: g.rows }, goal, history, answers, lang, recover });
  return g ? refineBox(r, image, g, onStage, onRough) : r;
}

// 지금 화면을 보며 사용자의 질문에 답 받기
export async function askScreen({ image, goal, question, history = [], answers = [], lang, onStage, onRough, mock = false }) {
  onStage?.('read');
  if (isMockMode || mock) return post({ image, goal, question, history, answers, lang, mock });
  const g = await withGrid(image);
  const r = await post({ image: g?.base64 || image, grid: g && { cols: g.cols, rows: g.rows }, goal, question, lang });
  return g ? refineBox(r, image, g, onStage, onRough) : r;
}

// 하고 싶은 일을 아직 안 정했을 때: 화면을 보고 할 만한 일 추천 받기
export function suggestScreen({ image, lang }) {
  return post({ image, suggest: true, lang });
}
