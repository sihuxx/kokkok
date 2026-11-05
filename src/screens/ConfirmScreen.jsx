import { useEffect } from 'react';
import { speak } from '../lib/speech.js';

export default function ConfirmScreen({ goal, onYes, onRetry }) {
  useEffect(() => {
    speak(`${goal}, 맞으세요?`);
  }, [goal]);

  return (
    <main className="screen confirm">
      <p className="label">이렇게 이해했어요</p>
      <p className="title-lg center">"{goal}"</p>
      <p className="body center">맞으면 키오스크 화면을 카메라로 비춰주세요</p>
      <div className="stack bottom">
        <button type="button" className="btn btn-primary" onClick={onYes}>
          네, 맞아요
        </button>
        <button type="button" className="btn btn-outline" onClick={onRetry}>
          다시 말할게요
        </button>
      </div>
    </main>
  );
}
