import { GearIcon, MicIcon, PhotoIcon } from '../components/Icons.jsx';

function CameraIcon({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

// 세 방법의 차이가 바로 보이게: 카메라·사진은 바로 시작, 말하기는 말부터
const MODES = [
  {
    id: 'camera',
    title: '카메라로 비추기',
    desc: '바로 카메라가 켜져요. 키오스크를 비추면 할 일을 골라드려요',
    tag: '키오스크 앞에서',
    Icon: CameraIcon,
    primary: true,
  },
  {
    id: 'photo',
    title: '사진으로 물어보기',
    desc: '찍어둔 사진이나 앱 화면 캡처를 올려주세요',
    tag: '폰 앱 · 찍어둔 사진',
    Icon: PhotoIcon,
  },
  {
    id: 'voice',
    title: '말로 시작하기',
    desc: '하고 싶은 일을 먼저 말하고, 그다음 화면을 보여주세요',
    tag: '할 일이 정해졌을 때',
    Icon: MicIcon,
  },
];

// 홈: 도움받을 방법 고르기
export default function HomeScreen({ onSelect, onSettings }) {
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

      <h1 className="title-xl home-title">
        안녕하세요!
        <br />
        어떻게 도와드릴까요?
      </h1>

      <div className="mode-list">
        {MODES.map(({ id, title, desc, tag, Icon, primary }) => (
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
