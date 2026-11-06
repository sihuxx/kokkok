import { useEffect } from 'react';
import { speakUi } from '../lib/speech.js';
import { PhotoIcon } from '../components/Icons.jsx';

function CameraIcon({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

const WAYS = [
  {
    id: 'camera',
    tag: '키오스크 앞이라면',
    title: '카메라로 비추기',
    desc: '키오스크 화면을 비추면 누를 곳을 바로 짚어드려요',
    Icon: CameraIcon,
    primary: true,
  },
  {
    id: 'photo',
    tag: '폰 앱 · 찍어둔 사진 · 예시 체험',
    title: '사진으로 보여주기',
    desc: '앱 화면 캡처나 사진을 올려주세요. 키오스크가 없으면 예시로 체험해요',
    Icon: PhotoIcon,
  },
];

// 2단계: 하고 싶은 일을 확인하고, 화면을 어떻게 보여줄지 고르기
export default function WayScreen({ goal, onSelect, onRetry }) {
  useEffect(() => {
    speakUi(goal ? `${goal}, 맞으세요? 화면을 어떻게 보여주실래요?` : '화면을 보여주시면 할 일을 골라드릴게요');
  }, [goal]);

  return (
    <main className="screen way">
      <button type="button" className="back-btn" onClick={onRetry}>
        ← 다시 말하기
      </button>

      <div className="way-goal">
        <span className="step-chip">2단계 · 화면 보여주기</span>
        {goal ? (
          <>
            <p className="label">하고 싶은 일</p>
            <p className="way-goal-text">"{goal}"</p>
          </>
        ) : (
          <p className="way-goal-text">화면을 보고 할 일을 골라드릴게요</p>
        )}
      </div>

      <h1 className="title-lg way-title">화면을 어떻게 보여주실래요?</h1>

      <div className="mode-list mode-list--two">
        {WAYS.map(({ id, tag, title, desc, Icon, primary }) => (
          <button
            key={id}
            type="button"
            className={`mode-card ${primary ? 'mode-card--primary' : ''}`}
            onClick={() => onSelect(id)}
          >
            <span className="mode-icon">
              <Icon size={40} />
            </span>
            <span className="mode-text">
              <span className="mode-tag">{tag}</span>
              <b>{title}</b>
              <span>{desc}</span>
            </span>
          </button>
        ))}
      </div>
    </main>
  );
}
