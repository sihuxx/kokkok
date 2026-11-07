import { useEffect } from 'react';
import { speakUi } from '../lib/speech.js';
import { CheckIcon } from '../components/Icons.jsx';

// 완료 화면
// - 실제로 해냈으면: "콕콕과 함께 N번 해냈어요" (혼자 할 수 있게 되는 게 목표라 횟수를 보여줌)
// - 연습(예시 화면)이었으면: 연습 횟수 + 실제 키오스크에서 해보기 버튼
export default function DoneScreen({ onHome, practice = false, record, onRealTry }) {
  const done = record?.done ?? 0;
  const count = practice ? record?.practice ?? 0 : done;

  useEffect(() => {
    speakUi(
      practice
        ? '연습 끝! 잘하셨어요. 이제 실제 키오스크에서도 해보세요'
        : `잘하셨어요! 다 끝났어요. 콕콕과 함께 ${done}번 해냈어요`,
    );
  }, [practice, done]);

  return (
    <main className="screen done">
      <div className="done-check" aria-hidden="true">
        <CheckIcon size={64} />
      </div>
      <h1 className="title-xl center">
        {practice ? (
          <>
            연습 끝!
            <br />
            잘하셨어요
          </>
        ) : (
          <>
            잘하셨어요!
            <br />다 끝났어요
          </>
        )}
      </h1>

      {count > 0 && (
        <div className="record-card">
          <span className="record-label">{practice ? '미리 연습한 횟수' : '콕콕과 함께 해낸 횟수'}</span>
          <b className="record-num">{count}번</b>
          <div className="record-dots" aria-hidden="true">
            {Array.from({ length: Math.min(count, 10) }, (_, i) => (
              <span key={i} />
            ))}
          </div>
        </div>
      )}

      <p className="body center">
        {practice ? '이제 실제 키오스크에서도 해보세요. 콕콕이 옆에서 도와드릴게요' : '다음에도 콕콕이 옆에서 도와드릴게요'}
      </p>

      <div className="stack bottom">
        {practice && onRealTry && (
          <button type="button" className="btn btn-primary" onClick={onRealTry}>
            실제 키오스크에서 해보기
          </button>
        )}
        <button type="button" className={`btn ${practice ? 'btn-outline' : 'btn-primary'}`} onClick={onHome}>
          처음으로
        </button>
      </div>
    </main>
  );
}
