import { useEffect } from 'react';
import { speakUi } from '../lib/speech.js';

export default function ConfirmScreen({ goal, onCamera, onPhoto, onRetry, onHome }) {
  useEffect(() => {
    speakUi(`${goal}, 맞으세요?`);
  }, [goal]);

  return (
    <main className="screen confirm">
      <button type="button" className="back-btn" onClick={onHome}>
        ← 홈
      </button>
      <p className="label">이렇게 이해했어요</p>
      <p className="title-lg center">"{goal}"</p>
      <p className="body center">키오스크는 카메라로 비추고, 폰 앱은 화면을 캡처해서 올려주세요</p>
      <div className="stack bottom">
        <button type="button" className="btn btn-primary" onClick={onCamera}>
          카메라로 비추기
        </button>
        <button type="button" className="btn btn-outline" onClick={onPhoto}>
          사진으로 물어보기
        </button>
        <button type="button" className="btn btn-ghost" onClick={onRetry}>
          다시 말할게요
        </button>
      </div>
    </main>
  );
}
