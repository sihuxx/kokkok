import { useEffect, useState } from 'react';
import { speechSupported, speakUi, useSpeechRecognition } from '../lib/speech.js';
import { langInfo, useSettings } from '../lib/settings.jsx';
import { GearIcon, MicIcon, PhotoIcon } from '../components/Icons.jsx';
import { readRecord } from '../lib/record.js';

function CameraIcon({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

// 말하기 어려울 때 쓰는 예시 (작은 글자 버튼). 대충만 정해도 됨: 메뉴·결제 방법은 안내 중에 콕콕이 다시 물어봄
const EXAMPLES = [
  { label: '카페 주문', goal: '카페에서 음료 주문하기' },
  { label: '병원 수납', goal: '병원에서 진료비 수납하기' },
  { label: '기차표', goal: '기차표 예매하기' },
  { label: '패스트푸드', goal: '패스트푸드점에서 햄버거 주문하기' },
];

// 예시로 체험해보기: 키오스크가 없어도 예시 화면으로 처음부터 끝까지
const DEMOS = [
  { id: 'cafe', label: '카페 주문', goal: '카페에서 음료 주문하기', pages: 5, match: /카페|커피|음료|라떼|라테|아메|아아|뜨아|유자|녹차|아이스티|에이드|초코|카푸치노/ },
  { id: 'hosp', label: '병원 수납', goal: '병원에서 진료비 수납하기', pages: 4, match: /병원|수납|진료/ },
];

// 홈: 왼쪽(폰은 위) 하고 싶은 일 말하기, 오른쪽(폰은 아래) 시작 버튼
// 하고 싶은 일은 말해도 되고 안 해도 됨 (안 하면 화면을 보고 콕콕이 골라줌)
export default function HomeScreen({ onStart, onSettings, onDemo }) {
  const { settings } = useSettings();
  const { start, stop, listening, transcript, setTranscript, error } = useSpeechRecognition({
    lang: langInfo(settings.lang).speech,
  });
  const [goal, setGoal] = useState('');
  const [typing, setTyping] = useState(!speechSupported);
  const [typed, setTyped] = useState('');
  const [record] = useState(readRecord);

  const pick = (text) => {
    setGoal(text);
    setTyping(false);
    speakUi(`${text}, 알겠어요. 카메라나 사진으로 시작해주세요`);
  };

  const reset = () => {
    setGoal('');
    setTyped('');
    setTranscript('');
  };

  // 말이 끝나면 그 내용으로 정하기
  useEffect(() => {
    if (!listening && transcript) pick(transcript);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening, transcript]);

  return (
    <main className={`screen home ${goal ? 'home--picked' : ''}`}>
      <div className="home-top">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true" />
          콕콕
        </span>
        {record.done > 0 && <span className="record-chip">콕콕과 함께 {record.done}번 해냈어요</span>}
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

        {goal ? (
          <div className="home-said" key="said">
            <p className="said-bubble">"{goal}"</p>
            <button type="button" className="link-btn" onClick={reset}>
              다시 말하기
            </button>
          </div>
        ) : (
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
            <div className="example-line">
              <span className="example-label">이렇게 말해도 돼요</span>
              <div className="example-list">
                {EXAMPLES.map((x) => (
                  <button key={x.label} type="button" className="example-btn" onClick={() => pick(x.goal)}>
                    {x.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="home-next">
        <div className="home-go">
          <p className="go-lead">{goal ? '이제 키오스크 화면을 보여주세요' : '말하지 않아도 화면을 보고 골라드려요'}</p>
          <button type="button" className="go-btn" onClick={() => onStart('camera', goal)}>
            <span className="go-icon">
              <CameraIcon />
            </span>
            <span className="go-text">
              <b>카메라로 시작하기</b>
              <span>키오스크 화면을 비춰주세요</span>
            </span>
          </button>
          <button type="button" className="go-btn go-btn--sub" onClick={() => onStart('photo', goal)}>
            <span className="go-icon">
              <PhotoIcon size={28} />
            </span>
            <span className="go-text">
              <b>사진으로 시작하기</b>
              <span>사진이나 화면 캡처를 올려주세요</span>
            </span>
          </button>
        </div>

        {onDemo && (
          <div className="home-demo">
            <h2 className="home-demo-title">줄 서기 전에 미리 연습해보세요</h2>
            <p className="home-demo-sub">뒷사람 눈치 볼 필요 없이, 예시 화면으로 처음부터 끝까지</p>
            <div className="demo-cards">
              {DEMOS.map((d) => (
                <button key={d.id} type="button" className="demo-card" onClick={() => onDemo(d.id, goal && d.match.test(goal) ? goal : d.goal)}>
                  <img src={`/samples/${d.id}-1.jpg`} alt="" />
                  <span className="demo-card-text">
                    <b>{d.label} 연습</b>
                    <span>화면 {d.pages}장 · 약 2분</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
