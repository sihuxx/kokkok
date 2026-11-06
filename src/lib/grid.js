// AI가 버튼 위치를 더 정확히 찾게 돕는 사진 도구
// 1) addGrid: 사진 위에 칸 이름(A1, B2…)이 적힌 격자를 그려서 AI가 "몇 번 칸"으로 답하게 함
// 2) regionAround: AI가 고른 칸 주변을 넉넉하게 잘라낼 범위 계산
// 3) cropImage: 그 범위를 확대해서 잘라냄 → AI가 확대된 사진에서 버튼을 다시 정확히 찾음

const COLS_LETTERS = 'ABCDEFGHIJ';

function loadImage(base64) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('사진을 열 수 없어요'));
    img.src = `data:image/jpeg;base64,${base64}`;
  });
}

function toBase64(canvas, quality = 0.85) {
  return canvas.toDataURL('image/jpeg', quality).split(',')[1];
}

// 사진 비율에 맞춰 칸이 정사각형에 가깝게: 짧은 변 short칸 (전체 사진 6칸, 확대 사진 8칸)
function gridSize(w, h, short = 6) {
  const long = Math.max(4, Math.min(10, Math.round((short * Math.max(w, h)) / Math.min(w, h))));
  return w >= h ? { cols: long, rows: short } : { cols: short, rows: long };
}

export async function addGrid(base64, { short = 6 } = {}) {
  const img = await loadImage(base64);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const { cols, rows } = gridSize(w, h, short);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  const cw = w / cols;
  const ch = h / rows;
  const line = Math.max(2, Math.round(Math.min(w, h) / 400));

  // 격자 선: 화면 글자를 가리지 않게 반투명
  ctx.strokeStyle = 'rgba(255, 0, 200, 0.55)';
  ctx.lineWidth = line;
  for (let c = 1; c < cols; c += 1) {
    ctx.beginPath();
    ctx.moveTo(c * cw, 0);
    ctx.lineTo(c * cw, h);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r += 1) {
    ctx.beginPath();
    ctx.moveTo(0, r * ch);
    ctx.lineTo(w, r * ch);
    ctx.stroke();
  }

  // 칸 이름: 각 칸 왼쪽 위 모서리에 작게
  const font = Math.max(12, Math.round(Math.min(cw, ch) / 6));
  ctx.font = `bold ${font}px sans-serif`;
  ctx.textBaseline = 'top';
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const label = `${COLS_LETTERS[c]}${r + 1}`;
      const x = c * cw + line;
      const y = r * ch + line;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(255, 0, 200, 0.85)';
      ctx.fillRect(x, y, tw + font * 0.5, font * 1.25);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, x + font * 0.25, y + font * 0.12);
    }
  }
  return { base64: toBase64(canvas), cols, rows };
}

// "C4" → 칸 번호. 범위 밖이면 null
function parseCell(cell, { cols, rows }) {
  const m = /^([A-J])\s*(\d{1,2})$/i.exec(String(cell || '').trim());
  if (!m) return null;
  const c = COLS_LETTERS.indexOf(m[1].toUpperCase());
  const r = Number(m[2]) - 1;
  if (c < 0 || c >= cols || r < 0 || r >= rows) return null;
  return { c, r };
}

// 칸 이름 목록 → 그 칸들을 모두 감싸는 box_2d (0~1000)
export function cellsToBox(cells, grid) {
  const list = (cells || []).map((c) => parseCell(c, grid)).filter(Boolean);
  if (!list.length) return null;
  const c0 = Math.min(...list.map((p) => p.c));
  const c1 = Math.max(...list.map((p) => p.c)) + 1;
  const r0 = Math.min(...list.map((p) => p.r));
  const r1 = Math.max(...list.map((p) => p.r)) + 1;
  // 너무 넓게 고르면(버튼 하나보다 큼) 믿지 않음
  if ((c1 - c0) * (r1 - r0) > 9) return null;
  const k = (v, n) => Math.round((v / n) * 1000);
  return [k(r0, grid.rows), k(c0, grid.cols), k(r1, grid.rows), k(c1, grid.cols)];
}

// 칸 한가운데 위치(0~1 비율)와 칸 크기
export function cellCenter(cell, grid) {
  const pos = parseCell(cell, grid);
  if (!pos) return null;
  return { x: (pos.c + 0.5) / grid.cols, y: (pos.r + 0.5) / grid.rows, w: 1 / grid.cols, h: 1 / grid.rows };
}

// 잘라낼 범위(0~1 비율): 고른 칸 + 주변 한 칸씩 (3×3칸).
// 칸 정보가 없으면 AI가 준 box_2d 를 넉넉히 키워서 사용
export function regionAround({ cell, box }, grid) {
  const pos = parseCell(cell, grid);
  let cx;
  let cy;
  let rw;
  let rh;
  if (pos) {
    cx = (pos.c + 0.5) / grid.cols;
    cy = (pos.r + 0.5) / grid.rows;
    rw = 3 / grid.cols;
    rh = 3 / grid.rows;
  } else if (box) {
    const [y0, x0, y1, x1] = box.map((n) => n / 1000);
    cx = (x0 + x1) / 2;
    cy = (y0 + y1) / 2;
    rw = Math.max(0.35, (x1 - x0) * 2.5);
    rh = Math.max(0.35, (y1 - y0) * 2.5);
  } else {
    return null;
  }
  rw = Math.min(1, rw);
  rh = Math.min(1, rh);
  const x = Math.min(Math.max(0, cx - rw / 2), 1 - rw);
  const y = Math.min(Math.max(0, cy - rh / 2), 1 - rh);
  return { x, y, w: rw, h: rh };
}

// 범위를 잘라서 긴 변 1024px 로 확대
export async function cropImage(base64, region, maxSide = 1024) {
  const img = await loadImage(base64);
  const sx = region.x * img.naturalWidth;
  const sy = region.y * img.naturalHeight;
  const sw = region.w * img.naturalWidth;
  const sh = region.h * img.naturalHeight;
  const scale = maxSide / Math.max(sw, sh);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return toBase64(canvas, 0.9);
}

// 잘라낸 사진 안의 box_2d → 원래 사진 기준 box_2d
export function boxFromRegion(box, region) {
  const [y0, x0, y1, x1] = box;
  const map = (v, start, size) => Math.round((start + (v / 1000) * size) * 1000);
  return [map(y0, region.y, region.h), map(x0, region.x, region.w), map(y1, region.y, region.h), map(x1, region.x, region.w)];
}
