import { useEffect, useState } from 'react';
import { speechSupported, useSpeechRecognition } from '../lib/speech.js';
import { langInfo, useSettings } from '../lib/settings.jsx';
import { GearIcon, MicIcon } from '../components/Icons.jsx';

// 자주 하는 일: 누르면 바로 목적이 정해짐
const QUICK = [
  { label: '커피 주문', goal: '카페에서 커피 주문하기' },
  { label: '병원 수납', goal: '병원 키오스크에서 진료비 수납하기' },
  { label: '기차표 예매', goal: '기차표 예매하기' },
  { label: '영화관 매점', goal: '영화관 매점에서 간식 주문하기' },
  { label: '패스트푸드', goal: '패스트푸드점에서 햄버거 세트 주문하기' },
  { label: '은행 송금', goal: '은행 앱으로 송금하기' },
];

// 홈: 하고 싶은 일부터 말하기 (목적을 알아야 AI가 정확히 짚어줄 수 있음)
// 말하기 · 자주 하는 일 · 글자 입력 중 편한 방법으로. 모르면 "화면 보고 골라주세요"
export default function HomeScreen({ onGoal, onSettings }) {
  const { settings } = useSettings();
  const { start, stop, listening, transcript, error } = useSpeechRecognition({
    lang: langInfo(settings.lang).speech,
  });
  const [typing, setTyping] = useState(!speechSupported);
  const [typed, setTyped] = useState('');

  // 말이 끝나면 다음 화면으로
  useEffect(() => {
    if (!listening && transcript) onGoal(transcript);
  }, [listening, transcript, onGoal]);

  return (
    <main className="screen home">
      <div className="home-top">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true" />
          콕콕
        </span>
        <button type="button" className="pill-btn" onClick={onSettings}>
          <GearIcon size={20} />
          설정
        </button>
      </div>

      <div className="home-main">
        <span className="step-chip">1단계 · 하고 싶은 일</span>
        <h1 className="title-xl home-title">
          무엇을
          <br />
          하실 건가요?
        </h1>
        <p className="home-sub">먼저 말씀해주시면, 그다음 화면에서 누를 곳을 정확히 짚어드려요</p>

        {speechSupported && (
          <div className="home-mic">
            <button
              type="button"
              className={`mic ${listening ? 'mic--on' : ''}`}
              onClick={listening ? stop : start}
              aria-label={listening ? '말하기 멈추기' : '말하기'}
            >
              <MicIcon size={64} />
            </button>
            <p className="mic-label">{listening ? '듣고 있어요…' : '누르고 말씀하세요'}</p>
            {transcript && <p className="live-caption">"{transcript}"</p>}
            {error && error !== 'no-speech' && <p className="hint">마이크 사용을 허용해주세요</p>}
          </div>
        )}

        {typing ? (
          <form
            className="type-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) onGoal(typed.trim());
            }}
          >
            <label htmlFor="goal-input" className="sr-only">
              하고 싶은 일
            </label>
            <input
              id="goal-input"
              className="text-input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="예: 따뜻한 아메리카노 한 잔"
            />
            <button type="submit" className="btn btn-primary">
              다음
            </button>
          </form>
        ) : (
          <button type="button" className="link-btn" onClick={() => setTyping(true)}>
            글자로 입력하기
          </button>
        )}
      </div>

      <section className="quick">
        <h2 className="label">자주 하는 일</h2>
        <div className="quick-grid">
          {QUICK.map((q) => (
            <button key={q.label} type="button" className="quick-item" onClick={() => onGoal(q.goal)}>
              {q.label}
            </button>
          ))}
        </div>
        <button type="button" className="quick-unsure" onClick={() => onGoal('')}>
          잘 모르겠어요 · 화면을 보고 골라주세요
        </button>
      </section>
    </main>
  );
}
