import { useEffect, useState } from 'react';

// 후면 카메라를 켜서 videoRef 에 연결 (HTTPS 또는 localhost 에서만 동작)
export function useCamera(videoRef) {
  const [status, setStatus] = useState('starting'); // starting | ready | denied | unsupported
  useEffect(() => {
    let stream;
    let cancelled = false;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) return;
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play().catch(() => {});
        setStatus('ready');
      } catch {
        setStatus('denied');
      }
    }
    start();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [videoRef]);
  return status;
}

// 지금 카메라 화면을 JPEG(base64)로 찍기. 전송량을 줄이려고 긴 변을 maxSide 로 줄임
export function captureFrame(video, maxSide = 1024, quality = 0.7) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const scale = Math.min(1, maxSide / Math.max(vw, vh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vw * scale);
  canvas.height = Math.round(vh * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return dataUrl.split(',')[1];
}
