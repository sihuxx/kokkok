import { useEffect, useState } from 'react';
import { speechSupported, useSpeechRecognition } from '../lib/speech.js';
import { langInfo, useSettings } from '../lib/settings.jsx';
import { MicIcon } from '../components/Icons.jsx';

const QUICK = [
  { label: '커피 주문', goal: '카페에서 따뜻한 커피 한 잔 주문하기' },
  { label: '병원 수납', goal: '병원 키오스크에서 진료비 수납하기' },
  { label: '기차표', goal: '기차표 예매하기' },
  { label: '은행 송금', goal: '은행 앱으로 송금하기' },
];

const MODE_LABEL = {
  camera: '카메라로 비추기',
  photo: '사진으로 물어보기',
  voice: '말로 시작하기',
};

// 하고 싶은 일 정하기: 말하기 · 자주 하는 일 · 글자 입력
export default function StartScreen({ mode = 'voice', onSubmit, onBack }) {
  const { settings } = useSettings();
  const { start, stop, listening, transcript, error } = useSpeechRecognition({
    lang: langInfo(settings.lang).speech,
  });
  const [typing, setTyping] = useState(!speechSupported);
  const [typed, setTyped] = useState('');

  // 말이 끝나면 다음 화면으로
  useEffect(() => {
    if (!listening && transcript) onSubmit(transcript);
  }, [listening, transcript, onSubmit]);

  return (
    <main className="screen start">
      <button type="button" className="back-btn" onClick={onBack}>
        ← 홈
      </button>
      <span className="mode-chip">{MODE_LABEL[mode]}</span>

      <h1 className="title-xl">
        무엇을
        <br />
        하실 건가요?
      </h1>

      {speechSupported && (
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
      )}

      {typing ? (
        <form
          className="type-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) onSubmit(typed.trim());
          }}
        >
          <label htmlFor="goal-input" className="hint">
            하고 싶은 일을 적어주세요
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
      ) : (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTyping(true)}>
          글자로 입력하기
        </button>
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
