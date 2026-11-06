import { useEffect, useState } from 'react';
import { speechSupported, speakUi, useSpeechRecognition } from '../lib/speech.js';
import { langInfo, useSettings } from '../lib/settings.jsx';
import { GearIcon, MicIcon, PhotoIcon } from '../components/Icons.jsx';

function CameraIcon({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

// 자주 하는 일: 말하기 어려울 때 쓰는 지름길 (앞의 3개만 보이고 나머지는 더보기)
// 대충만 정해도 됨: 메뉴·결제 방법은 안내 중에 콕콕이 다시 물어봄
const QUICK = [
  { label: '카페 주문', goal: '카페에서 음료 주문하기' },
  { label: '병원 수납', goal: '병원에서 진료비 수납하기' },
  { label: '기차표', goal: '기차표 예매하기' },
  { label: '영화관 매점', goal: '영화관 매점에서 간식 주문하기' },
  { label: '패스트푸드', goal: '패스트푸드점에서 햄버거 주문하기' },
  { label: '은행 송금', goal: '은행 앱으로 송금하기' },
];

// 홈: 한 화면에서 콕콕과 대화하듯 진행
// 처음: 큰 마이크로 하고 싶은 일 말하기 (아래 작은 버튼은 지름길)
// 정하면: 같은 화면에서 말한 내용이 말풍선으로 남고, 큰 "키오스크 비추기" 버튼이 나타남
// 심사위원 체험: 키오스크 없이 홈에서 바로 끝까지 해볼 수 있는 예시
const DEMOS = [
  { id: 'cafe', label: '카페 주문', goal: '카페에서 음료 주문하기' },
  { id: 'hosp', label: '병원 수납', goal: '병원에서 진료비 수납하기' },
];

export default function HomeScreen({ onStart, onSettings, onDemo }) {
  const { settings } = useSettings();
  const { start, stop, listening, transcript, setTranscript, error } = useSpeechRecognition({
    lang: langInfo(settings.lang).speech,
  });
  const [goal, setGoal] = useState(null); // null: 아직 안 정함 · '': 화면 보고 골라주기
  const [typing, setTyping] = useState(!speechSupported);
  const [typed, setTyped] = useState('');
  const [more, setMore] = useState(false);

  const pick = (text) => {
    setGoal(text);
    speakUi(text ? `${text}, 알겠어요. 키오스크를 비춰주세요` : '화면을 보여주시면 할 일을 골라드릴게요');
  };

  const reset = () => {
    setGoal(null);
    setTyped('');
    setTranscript('');
  };

  // 말이 끝나면 그 내용으로 정하기
  useEffect(() => {
    if (!listening && transcript) {
      setGoal(transcript);
      speakUi(`${transcript}, 알겠어요. 키오스크를 비춰주세요`);
    }
  }, [listening, transcript]);

  const picked = goal !== null;
  const quick = more ? QUICK : QUICK.slice(0, 3);

  return (
    <main className={`screen home ${picked ? 'home--picked' : ''}`}>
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

      <section className="home-ask" aria-live="polite">
        <h1 className="title-xl home-title">
          안녕하세요!
          <br />
          무엇을 도와드릴까요?
        </h1>

        {!picked ? (
          <div className="home-talk" key="talk">
            {speechSupported && (
              <>
                <button
                  type="button"
                  className={`mic ${listening ? 'mic--on' : ''}`}
                  onClick={listening ? stop : start}
                  aria-label={listening ? '말하기 멈추기' : '말하기'}
                >
                  <MicIcon size={64} />
                </button>
                <p className="mic-label">{listening ? transcript || '듣고 있어요…' : '누르고 말씀하세요'}</p>
                {error && error !== 'no-speech' && <p className="hint">마이크 사용을 허용해주세요</p>}
              </>
            )}
            {typing ? (
              <form
                className="type-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typed.trim()) pick(typed.trim());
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
                  placeholder="예: 따뜻한 아메리카노 주문"
                  autoFocus={speechSupported}
                />
                <button type="submit" className="btn btn-primary">
                  확인
                </button>
              </form>
            ) : (
              <button type="button" className="link-btn" onClick={() => setTyping(true)}>
                글자로 입력하기
              </button>
            )}
          </div>
        ) : (
          <div className="home-said" key="said">
            <p className="said-bubble">{goal ? `"${goal}"` : '화면을 보고 할 일을 골라드릴게요'}</p>
            <button type="button" className="link-btn" onClick={reset}>
              다시 말하기
            </button>
          </div>
        )}
      </section>

      <section className="home-next">
        {!picked ? (
          <div className="home-quick" key="quick">
            <h2 className="label">이런 걸 도와드려요</h2>
            <div className="quick-pills">
              {quick.map((q) => (
                <button key={q.label} type="button" className="quick-pill" onClick={() => pick(q.goal)}>
                  {q.label}
                </button>
              ))}
              {!more && (
                <button type="button" className="quick-pill quick-pill--more" onClick={() => setMore(true)}>
                  더보기
                </button>
              )}
            </div>
            <button type="button" className="link-btn link-btn--left" onClick={() => pick('')}>
              잘 모르겠어요 · 화면 보고 골라주세요
            </button>
          </div>
        ) : (
          <div className="home-go" key="go">
            <button type="button" className="go-btn" onClick={() => onStart('camera', goal)}>
              <span className="go-icon">
                <CameraIcon />
              </span>
              <span className="go-text">
                <b>키오스크 비추기</b>
                <span>카메라가 켜지면 화면을 비춰주세요</span>
              </span>
            </button>
            <button type="button" className="photo-link" onClick={() => onStart('photo', goal)}>
              <PhotoIcon size={22} />
              사진으로 보여주기
            </button>
          </div>
        )}
      </section>

      {onDemo && (
        <section className="demo-box" aria-labelledby="demo-title">
          <div className="demo-head">
            <b id="demo-title">심사위원 바로 체험</b>
            <span>키오스크 없이 예시 화면으로 처음부터 끝까지</span>
          </div>
          <div className="demo-btns">
            {DEMOS.map((d) => (
              <button key={d.id} type="button" className="demo-btn" onClick={() => onDemo(d.id, d.goal)}>
                {d.label}
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
