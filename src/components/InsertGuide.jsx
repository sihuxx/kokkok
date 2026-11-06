// 결제할 때 카드·현금·페이를 어디에 어떻게 넣는지 그림과 함께 알려주는 카드
// AI가 insert('card' | 'cash' | 'pay')를 주면 보여줌. hint: AI가 사진을 보고 알려준 위치
const GUIDES = {
  card: {
    title: '카드 넣는 법',
    steps: ['화면 아래쪽 카드 투입구를 찾아요', '금색 칩이 앞쪽으로 가게 끝까지 꽂아요', '"결제 완료"가 나올 때까지 빼지 않아요'],
  },
  cash: {
    title: '현금 넣는 법',
    steps: ['화면 옆 지폐 투입구를 찾아요', '지폐를 펴서 한 장씩 넣어요', '거스름돈은 아래 반환구에서 꼭 챙겨요'],
  },
  pay: {
    title: '페이(폰)로 내는 법',
    steps: ['폰에서 삼성페이·카카오페이 같은 결제 화면을 켜요', '폰 뒷면을 카드 단말기에 대요', '"결제 완료"가 나올 때까지 떼지 않아요'],
  },
};

function Art({ kind }) {
  if (kind === 'cash') {
    return (
      <svg viewBox="0 0 120 90" className="insert-art" aria-hidden="true">
        <rect x="10" y="8" width="100" height="74" rx="10" fill="#e9e3df" />
        <rect x="70" y="20" width="30" height="8" rx="4" fill="#2a1a17" />
        <g className="insert-move">
          <rect x="74" y="34" width="22" height="36" rx="3" fill="#7fae5b" />
          <circle cx="85" cy="52" r="6" fill="#fff" opacity=".7" />
        </g>
        <rect x="22" y="58" width="36" height="12" rx="6" fill="#fff" />
        <text x="40" y="67" fontSize="8" textAnchor="middle" fill="#6e544d">반환구</text>
      </svg>
    );
  }
  if (kind === 'pay') {
    return (
      <svg viewBox="0 0 120 90" className="insert-art" aria-hidden="true">
        <rect x="56" y="30" width="50" height="50" rx="10" fill="#e9e3df" />
        <path d="M74 50a10 10 0 0 1 14 0M70 45a16 16 0 0 1 22 0" fill="none" stroke="#c8402e" strokeWidth="3" strokeLinecap="round" />
        <g className="insert-move insert-move--side">
          <rect x="14" y="10" width="30" height="54" rx="7" fill="#2a1a17" />
          <rect x="18" y="16" width="22" height="40" rx="3" fill="#fde3dc" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 90" className="insert-art" aria-hidden="true">
      <rect x="10" y="50" width="100" height="32" rx="10" fill="#e9e3df" />
      <rect x="34" y="60" width="52" height="7" rx="3.5" fill="#2a1a17" />
      <g className="insert-move">
        <rect x="40" y="8" width="40" height="56" rx="6" fill="#4d7ea8" />
        <rect x="47" y="46" width="12" height="10" rx="2" fill="#e9c46a" />
      </g>
    </svg>
  );
}

export default function InsertGuide({ kind, hint }) {
  const g = GUIDES[kind];
  if (!g) return null;
  return (
    <div className="insert" role="note">
      <Art kind={kind} />
      <div className="insert-text">
        <span className="insert-title">{g.title}</span>
        <ol>
          {g.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {hint && <p className="insert-hint">{hint}</p>}
      </div>
    </div>
  );
}
