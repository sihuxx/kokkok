import { GearIcon, MicIcon, PhotoIcon } from '../components/Icons.jsx';

function CameraIcon({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

const MODES = [
  {
    id: 'camera',
    title: '카메라로 비추기',
    desc: '키오스크 화면을 비추면 누를 곳을 짚어드려요',
    Icon: CameraIcon,
    primary: true,
  },
  {
    id: 'photo',
    title: '사진으로 물어보기',
    desc: '앱 화면을 캡처하거나 찍은 사진을 올려주세요',
    Icon: PhotoIcon,
  },
  {
    id: 'voice',
    title: '말로 시작하기',
    desc: '하고 싶은 일을 먼저 말씀해주세요',
    Icon: MicIcon,
  },
];

// 홈: 도움받을 방법 고르기
export default function HomeScreen({ onSelect, onSettings, onAbout }) {
  return (
    <main className="screen home">
      <div className="home-top">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true" />
          콕콕
        </span>
        <button type="button" className="settings-btn settings-btn--inline" onClick={onSettings}>
          <GearIcon size={22} />
          보기 설정
        </button>
      </div>

      <h1 className="title-xl home-title">
        안녕하세요!
        <br />
        어떻게 도와드릴까요?
      </h1>

      <div className="mode-list">
        {MODES.map(({ id, title, desc, Icon, primary }) => (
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
              <b>{title}</b>
              <span>{desc}</span>
            </span>
          </button>
        ))}
      </div>

      <button type="button" className="btn btn-ghost btn-sm home-about" onClick={onAbout}>
        콕콕 소개 보기
      </button>
    </main>
  );
}
