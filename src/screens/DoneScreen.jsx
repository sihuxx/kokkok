import { useEffect } from 'react';
import { speakUi } from '../lib/speech.js';
import { CheckIcon } from '../components/Icons.jsx';

export default function DoneScreen({ onHome }) {
  useEffect(() => {
    speakUi('잘하셨어요! 다 끝났어요');
  }, []);

  return (
    <main className="screen done">
      <div className="done-check" aria-hidden="true">
        <CheckIcon size={64} />
      </div>
      <h1 className="title-xl center">
        잘하셨어요!
        <br />다 끝났어요
      </h1>
      <p className="body center">다음에도 콕콕이 옆에서 도와드릴게요</p>
      <div className="stack bottom">
        <button type="button" className="btn btn-primary" onClick={onHome}>
          처음으로
        </button>
      </div>
    </main>
  );
}
