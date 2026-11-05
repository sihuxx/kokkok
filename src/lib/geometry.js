// AI 좌표(box_2d: [ymin, xmin, ymax, xmax], 0~1000)를
// object-fit: cover 로 보이는 video 요소 위의 픽셀 위치로 바꾸기
export function boxToRect(box, video) {
  if (!box || !video) return null;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const cw = video.clientWidth;
  const ch = video.clientHeight;
  if (!vw || !vh || !cw || !ch) return null;

  const scale = Math.max(cw / vw, ch / vh);
  const dispW = vw * scale;
  const dispH = vh * scale;
  const offX = (cw - dispW) / 2;
  const offY = (ch - dispH) / 2;

  const [ymin, xmin, ymax, xmax] = box;
  const pad = 10; // 버튼보다 살짝 크게
  return {
    left: offX + (xmin / 1000) * dispW - pad,
    top: offY + (ymin / 1000) * dispH - pad,
    width: ((xmax - xmin) / 1000) * dispW + pad * 2,
    height: ((ymax - ymin) / 1000) * dispH + pad * 2,
  };
}
