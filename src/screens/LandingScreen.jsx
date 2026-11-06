import { useRef, useState } from 'react';
import { MicIcon, PhotoIcon } from '../components/Icons.jsx';

function CameraIcon({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

// 1단계 그림: 키오스크 앞에서 폰으로 비추는 장면
function ArtIntro() {
  return (
    <div className="ob-art ob-art--intro" aria-hidden="true">
      <div className="ob-kiosk">
        <span className="ob-kiosk-head">MENU</span>
        <div className="ob-grid">
          <span className="ob-cell ob-cell--on">아메리카노</span>
          <span className="ob-cell">카페라떼</span>
          <span className="ob-cell">유자차</span>
          <span className="ob-cell">녹차라떼</span>
        </div>
      </div>
      <div className="ob-stats">
        <span>
          <b>64.2%</b> 키오스크 주문이 어렵다는 어르신
        </span>
        <span>
          <b>17.9%</b> 혼자 쓸 수 있는 어르신
        </span>
      </div>
      <p className="ob-source">65세 이상 기준 · 보건복지부 2020 노인실태조사, 한국보건사회연구원 2023 노인실태조사 분석</p>
    </div>
  );
}

// 2단계 그림: 표시 + 자막 + 목소리
function ArtGuide() {
  return (
    <div className="ob-art" aria-hidden="true">
      <div className="ob-phone">
        <div className="ob-phone-cam">
          <span className="ob-btn-mock">주문하기</span>
        </div>
        <div className="ob-phone-cap">
          아래쪽 <mark className="hl">주문하기</mark>를 눌러주세요
        </div>
      </div>
      <div className="ob-chips">
        <span>동그라미 표시</span>
        <span>큰 자막</span>
        <span>목소리</span>
      </div>
    </div>
  );
}

// 3단계 그림: 콕콕이 먼저 물어보기 + 카드 넣는 곳 안내
function ArtAsk() {
  return (
    <div className="ob-art ob-art--ask" aria-hidden="true">
      <div className="ob-bubble ob-bubble--ai">어떻게 계산하실 건가요?</div>
      <div className="ob-answers">
        <span className="is-on">카드</span>
        <span>현금</span>
        <span>페이</span>
      </div>
      <div className="ob-bubble ob-bubble--ai">화면 아래 카드 투입구에 꽂아주세요. 끝날 때까지 빼지 마세요</div>
      <div className="ob-pay">
        <span className="ob-pay-kind">결제 전 확인</span>
        <div className="ob-pay-row">
          <span>결제 금액</span>
          <b>4,500원</b>
        </div>
      </div>
    </div>
  );
}

// 4단계 그림: 말하기 → 보여주기 → 안내받기 순서
function ArtStart() {
  return (
    <div className="ob-art ob-art--start" aria-hidden="true">
      <div className="ob-way ob-way--main">
        <span className="ob-num">1</span>
        <MicIcon size={28} />
        <b>하고 싶은 일 말하기</b>
      </div>
      <div className="ob-way">
        <span className="ob-num">2</span>
        <CameraIcon />
        <b>카메라나 사진으로 보여주기</b>
      </div>
      <div className="ob-way">
        <span className="ob-num">3</span>
        <PhotoIcon size={28} />
        <b>콕콕 짚어주는 곳 누르기</b>
      </div>
    </div>
  );
}

const STEPS = [
  {
    title: (
      <>
        키오스크 앞에서 막힐 때,
        <br />
        폰으로 비추면 <em>콕콕</em>
      </>
    ),
    desc: '처음 보는 키오스크 화면도 AI가 읽고, 옆에서 손주처럼 하나씩 알려드려요.',
    Art: ArtIntro,
  },
  {
    title: (
      <>
        누를 곳을
        <br />
        <em>콕콕</em> 짚어드려요
      </>
    ),
    desc: '화면 위 동그라미 표시, 큰 자막, 천천히 읽어주는 목소리로 한 단계씩 안내해요.',
    Art: ArtGuide,
  },
  {
    title: (
      <>
        헷갈리면
        <br />
        콕콕이 <em>먼저</em> 물어봐요
      </>
    ),
    desc: '어떤 메뉴인지, 카드·현금·페이 중 무엇으로 낼지 여쭤보고 카드 넣는 곳까지 알려드려요. 결제 전에는 금액도 크게 확인해드려요.',
    Art: ArtAsk,
  },
  {
    title: (
      <>
        말하고, 보여주면
        <br />
        <em>끝</em>이에요
      </>
    ),
    desc: '먼저 하고 싶은 일을 말씀하세요. 그다음 키오스크는 카메라로, 폰 앱은 사진으로 보여주시면 돼요.',
    Art: ArtStart,
  },
];

// 소개(랜딩): 4단계로 넘겨 보는 온보딩
export default function LandingScreen({ onStart }) {
  const [step, setStep] = useState(0);
  const touchX = useRef(null);
  const last = step === STEPS.length - 1;
  const { title, desc, Art } = STEPS[step];

  const go = (n) => setStep(Math.max(0, Math.min(STEPS.length - 1, n)));

  return (
    <main
      className="screen onboard"
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (dx < -50) go(step + 1);
        if (dx > 50) go(step - 1);
        touchX.current = null;
      }}
    >
      <div className="onboard-top">
        <span className="brand">
          <span className="brand-mark" aria-hidden="true" />
          콕콕
        </span>
        {!last && (
          <button type="button" className="skip-btn" onClick={onStart}>
            건너뛰기
          </button>
        )}
      </div>

      <div className="onboard-left">
        <section className="onboard-text" aria-live="polite">
          {/* 단계 표시는 제목 위에 */}
          <div className="dots" role="tablist" aria-label="소개 단계">
            {STEPS.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={`${i + 1}단계`}
                className={`dot ${i === step ? 'is-on' : ''}`}
                onClick={() => go(i)}
              />
            ))}
          </div>
          <h1 className="onboard-title" key={`t${step}`}>
            {title}
          </h1>
          <p className="onboard-desc" key={`d${step}`}>
            {desc}
          </p>
        </section>

        <div className="onboard-foot">
          <div className="onboard-actions">
            {step > 0 && (
              <button type="button" className="btn btn-outline" onClick={() => go(step - 1)}>
                이전
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={last ? onStart : () => go(step + 1)}>
              {last ? '콕콕 시작하기' : '다음'}
            </button>
          </div>
          {last && <p className="source">영상은 저장하지 않으며, 비밀번호·카드번호 화면은 분석하지 않아요</p>}
        </div>
      </div>

      <div className="onboard-art" key={`a${step}`}>
        <Art />
      </div>
    </main>
  );
}
