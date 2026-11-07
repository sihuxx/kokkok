// AI 좌표(box_2d: [ymin, xmin, ymax, xmax], 0~1000)를 화면 위 픽셀 위치로 바꾸기
// srcW/srcH: 원본(영상·사진) 크기, cw/ch: 화면에 보이는 요소 크기
// mode: 'cover'(카메라 영상처럼 꽉 채워 잘림) | 'contain'(사진처럼 전체가 보임)
function mapBox(box, srcW, srcH, cw, ch, mode) {
  if (!box || !srcW || !srcH || !cw || !ch) return null;
  const scale = mode === 'cover' ? Math.max(cw / srcW, ch / srcH) : Math.min(cw / srcW, ch / srcH);
  const dispW = srcW * scale;
  const dispH = srcH * scale;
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

// 카메라 영상(video, object-fit: cover) 위 위치
export function boxToRect(box, video) {
  if (!video) return null;
  return mapBox(box, video.videoWidth, video.videoHeight, video.clientWidth, video.clientHeight, 'cover');
}

// 멈춰서 보여주는 화면(img, object-fit: cover) 위 위치
// 실시간 영상 크기가 아니라 "분석한 그 사진" 크기로 계산해야, 폰을 돌리거나 해상도가 바뀌어도 어긋나지 않음
export function boxToRectOnStill(box, img) {
  if (!img || !img.naturalWidth) return null;
  return mapBox(box, img.naturalWidth, img.naturalHeight, img.clientWidth, img.clientHeight, 'cover');
}

// 올린 사진(img) 위 위치
export function boxToRectOnImage(box, img) {
  if (!img) return null;
  return mapBox(box, img.naturalWidth, img.naturalHeight, img.clientWidth, img.clientHeight, 'contain');
}
