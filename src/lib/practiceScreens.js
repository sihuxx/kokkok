// 연습 화면 다시 그리기: 사용자가 말한 주문(메뉴·온도·크기)에 맞게 예시 카페 화면의 글자를 바꿈
// 예: "유자차"라고 했는데 다음 화면에 "아메리카노 4,500원"이 나오면 헷갈리니까
// 원래 글자 자리를 배경색으로 덮고 새 글자를 씀 (자리·크기는 public/samples 예시 화면 기준, 720×1080)
import { won } from '../../api/_order.js';

const FONT = "'Pretendard Variable', Pretendard, 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const INK = '#1d2a33';
const PAGE = '#f4f6f8';

// 화면별 바꿀 글자: 덮을 칸(x,y,w,h), 쓸 자리(tx, align), 글자 모양
function patchesFor(name, o) {
  const menu = o.menu?.name || '아메리카노';
  const base = o.menu?.price || 4500;
  const temp = o.temp || 'HOT';
  const size = o.big ? '크게' : '기본';
  switch (name) {
    case 'cafe-2':
      return [
        { x: 40, y: 146, w: 640, h: 58, bg: PAGE, text: menu, tx: 360, align: 'center', size: 34, weight: 800, color: INK },
        { x: 84, y: 984, w: 150, h: 40, bg: '#fff', text: won(base), tx: 85, align: 'left', size: 28, weight: 700, color: INK },
      ];
    case 'cafe-3':
      return [
        { x: 72, y: 251, w: 500, h: 35, bg: '#fff', text: `${menu} (${temp} · ${size})`, tx: 76, align: 'left', size: 24, weight: 400, color: '#000' },
        { x: 470, y: 324, w: 178, h: 35, bg: '#fff', text: won(o.price), tx: 644, align: 'right', size: 24, weight: 400, color: '#000' },
        { x: 430, y: 397, w: 218, h: 44, bg: '#fff', text: won(o.price), tx: 644, align: 'right', size: 30, weight: 700, color: '#000' },
      ];
    case 'cafe-4':
      return [{ x: 40, y: 205, w: 640, h: 32, bg: PAGE, text: `총 결제 금액 ${won(o.price)}`, tx: 360, align: 'center', size: 22, weight: 400, color: 'rgb(91, 107, 117)' }];
    case 'cafe-5':
      return [{ x: 130, y: 984, w: 150, h: 40, bg: '#fff', text: won(o.price), tx: 132, align: 'left', size: 28, weight: 700, color: INK }];
    default:
      return [];
  }
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('예시 사진을 불러오지 못했어요'));
    img.src = url;
  });
}

// 바꿀 글자가 없으면 null (원래 사진 그대로 사용)
export async function drawPracticeScreen(name, order) {
  const patches = patchesFor(name, order);
  if (!patches.length) return null;
  const img = await loadImage(`/samples/${name}.jpg`);
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  // 예시 화면이 720×1080 기준이라, 크기가 다르면 비율만큼 늘림
  const k = img.naturalWidth / 720;
  for (const p of patches) {
    ctx.fillStyle = p.bg;
    // 원래 글자 가장자리(사진 압축 자국)까지 덮게 사방 4px 더
    ctx.fillRect((p.x - 4) * k, (p.y - 4) * k, (p.w + 8) * k, (p.h + 8) * k);
    ctx.fillStyle = p.color;
    ctx.font = `${p.weight} ${p.size * k}px ${FONT}`;
    ctx.textAlign = p.align;
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, p.tx * k, (p.y + p.h / 2) * k);
  }
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
}
