import { useEffect, useState } from 'react';
import { speechSupported, useSpeechRecognition } from '../lib/speech.js';
import { MicIcon } from '../components/Icons.jsx';

const QUICK = [
  { label: '커피', goal: '카페에서 따뜻한 커피 한 잔 주문하기' },
  { label: '병원', goal: '병원 키오스크에서 진료비 수납하기' },
  { label: '기차표', goal: '기차표 예매하기' },
];

export default function StartScreen({ onSubmit }) {
  const { start, stop, listening, transcript, error } = useSpeechRecognition();
  const [typed, setTyped] = useState('');

  // 말이 끝나면 다음 화면으로
  useEffect(() => {
    if (!listening && transcript) onSubmit(transcript);
  }, [listening, transcript, onSubmit]);

  return (
    <main className="screen start">
      <h1 className="title-xl">
        무엇을
        <br />
        도와드릴까요?
      </h1>

      {speechSupported ? (
        <>
          <button
            type="button"
            className={`mic ${listening ? 'mic--on' : ''}`}
            onClick={listening ? stop : start}
            aria-label={listening ? '말하기 멈추기' : '말하기'}
          >
            <MicIcon size={72} />
          </button>
          <p className="mic-label">{listening ? '듣고 있어요…' : '누르고 말씀하세요'}</p>
          {transcript && <p className="live-caption">"{transcript}"</p>}
          {error && error !== 'no-speech' && <p className="hint">마이크 사용을 허용해주세요</p>}
        </>
      ) : (
        <form
          className="type-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) onSubmit(typed.trim());
          }}
        >
          <label htmlFor="goal-input" className="hint">
            이 브라우저는 음성 인식을 지원하지 않아요. 하고 싶은 일을 적어주세요
          </label>
          <input
            id="goal-input"
            className="text-input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="예: 커피 한 잔 주문하기"
          />
          <button type="submit" className="btn btn-primary">
            시작하기
          </button>
        </form>
      )}

      <section className="quick">
        <h2 className="label">자주 하는 일</h2>
        <div className="quick-grid">
          {QUICK.map((q) => (
            <button key={q.label} type="button" className="quick-item" onClick={() => onSubmit(q.goal)}>
              {q.label}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
