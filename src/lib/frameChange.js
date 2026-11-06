import { useEffect, useRef } from 'react';

// 화면 변화 감지: 영상을 아주 작게 줄여 이전 프레임과 밝기 차이를 비교
// 화면이 크게 바뀐 뒤(changeThreshold) 다시 멈춰 있으면(stableMs) onStableChange 호출
// onMotion(true): 폰이 움직이거나 화면이 바뀌는 중 / onMotion(false): 다시 멈춤
export function useFrameChange(videoRef, onStableChange, {
  onMotion,
  enabled = true,
  intervalMs = 250,
  changeThreshold = 18,
  stableThreshold = 6,
  stableMs = 700,
} = {}) {
  const cbRef = useRef(onStableChange);
  cbRef.current = onStableChange;
  const motionRef = useRef(onMotion);
  motionRef.current = onMotion;

  useEffect(() => {
    if (!enabled) return undefined;
    const W = 64;
    const H = 48;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let prev = null;
    let changed = false;
    let stableSince = 0;

    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!video || !video.videoWidth) return;
      ctx.drawImage(video, 0, 0, W, H);
      const { data } = ctx.getImageData(0, 0, W, H);
      const gray = new Uint8Array(W * H);
      for (let i = 0, j = 0; i < data.length; i += 4, j++) {
        gray[j] = (data[i] * 3 + data[i + 1] * 6 + data[i + 2]) / 10;
      }
      if (prev) {
        let sum = 0;
        for (let k = 0; k < gray.length; k++) sum += Math.abs(gray[k] - prev[k]);
        const diff = sum / gray.length;
        const now = performance.now();
        if (diff > changeThreshold) {
          if (!changed) motionRef.current?.(true);
          changed = true;
          stableSince = 0;
        } else if (changed && diff < stableThreshold) {
          if (!stableSince) stableSince = now;
          if (now - stableSince > stableMs) {
            changed = false;
            stableSince = 0;
            motionRef.current?.(false);
            cbRef.current?.();
          }
        }
      }
      prev = gray;
    }, intervalMs);

    return () => {
      clearInterval(timer);
      if (changed) motionRef.current?.(false);
    };
  }, [videoRef, enabled, intervalMs, changeThreshold, stableThreshold, stableMs]);
}
