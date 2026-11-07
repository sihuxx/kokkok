import { useEffect, useState } from 'react';
import AskButton from './AskButton.jsx';

// 기다리는 동안 보여줄 문구
const STAGE_TEXT = {
  read: '화면을 읽고 있어요…',
  locate: '누를 곳을 정확히 찾고 있어요…',
  rough: '대략 이쯤이에요. 정확한 곳을 찾고 있어요…',
  slow: '인터넷이 느린 것 같아요. 조금만 기다려주세요…',
};

// 8초 넘게 기다리면 "느린 것 같아요" 안내
function useSlow(busy) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (!busy) return undefined;
    const t = setTimeout(() => setSlow(true), 8000);
    return () => clearTimeout(t);
  }, [busy]);
  return slow;
}

// 정확한 자리를 못 찾았을 때 안내 (대략 위치가 있으면 "이 근처")
const nearLine = (target, rough) =>
  rough
    ? `정확한 자리는 못 찾았지만 표시한 근처에 있어요. "${target}" 글자를 찾아 눌러주세요`
    : `정확한 위치는 찾지 못해서 표시하지 않았어요. 화면에서 "${target}" 글자를 찾아 눌러주세요`;

// 못 찾았을 때 이유별로 어떻게 하면 되는지
const NOT_FOUND_TIPS = {
  blurry: ['폰을 한 뼘쯤 뒤로 빼주세요', '불빛이 반사되지 않게 살짝 비스듬히 비춰주세요'],
  not_screen: ['키오스크 화면이 가운데 오도록 비춰주세요'],
  no_button: ['다른 화면일 수 있어요. 처음 화면이나 이전 화면으로 가보세요', '그래도 없으면 직원에게 물어봐 주세요'],
  cut_off: ['화살표 쪽으로 폰을 조금 움직여주세요'],
};

// 화면 아래(PC는 오른쪽) 자막 영역
// - picker 가 있으면: 하고 싶은 일 고르기 화면
// - result.choice 가 있으면: 콕콕이 되묻는 질문(메뉴·결제 방법 등)과 선택지
// - 없으면: 안내 자막(또는 질문에 대한 답) + 물어보기 + 버튼들
// - notice: AI 연결 문제처럼 사용자가 알아야 할 원인
export default function GuidePanel({
  caption, result, answer, goal, answers = [], busy, stage, rough = false, onReplay, onAsk, onChoose, actions, picker, notice, mockReason, extra,
}) {
  const slow = useSlow(busy);
  const choice = !answer && result?.choice;
  return (
    <section className={`caption ${result?.isSensitive ? 'caption--safe' : ''}`} aria-live="polite">
      {picker || (
        <>
          {choice ? (
            <div className="choice">
              <span className="choice-tag">콕콕이 여쭤볼게요</span>
              <button type="button" className="caption-text" onClick={() => onReplay(choice.question)} aria-label="질문 다시 듣기">
                {choice.question}
              </button>
              <div className="picker-chips">
                {choice.options.map((o) => (
                  <button key={o} type="button" className="picker-chip" onClick={() => onChoose(o)} disabled={busy}>
                    {o}
                  </button>
                ))}
              </div>
              <AskButton onAsk={onChoose} disabled={busy} label="말로 대답하기" typeLabel="글자로 대답하기" placeholder="예: 따뜻한 아메리카노" />
            </div>
          ) : result?.notFound && !answer ? (
            <div className="notfound">
              <span className="notfound-tag">찾지 못했어요</span>
              <button type="button" className="caption-text" onClick={() => onReplay()} aria-label="안내 다시 듣기">
                {result.instruction}
              </button>
              <ul className="notfound-tips">
                {(NOT_FOUND_TIPS[result.notFound] || []).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ) : answer ? (
            <div className="answer">
              <span className="caption-sub">질문: "{answer.question}"</span>
              <button type="button" className="caption-text" onClick={() => onReplay(answer.answer)} aria-label="답 다시 듣기">
                <Highlighted text={answer.answer} target={answer.target} />
              </button>
              {answer.locateFailed && !busy && <p className="caption-sub caption-warn">{nearLine(answer.target, answer.roughBox)}</p>}
            </div>
          ) : (
            <>
              {result?.recover && !busy && <span className="recover-tag">괜찮아요, 되돌아가요</span>}
              <button
                key={result?.instruction || (typeof caption === 'string' ? caption : 'caption')}
                type="button"
                className="caption-text"
                onClick={() => onReplay()}
                aria-label="안내 다시 듣기"
              >
                {caption}
              </button>
            </>
          )}
          {busy && stage && (
            <p className="caption-sub busy-line">
              <span className="busy-dot" aria-hidden="true" />
              {STAGE_TEXT[slow ? 'slow' : stage === 'locate' && rough ? 'rough' : stage]}
            </p>
          )}
          {result?.locateFailed && !answer && !busy && <p className="caption-sub caption-warn">{nearLine(result.target, result.roughBox)}</p>}
          {extra}
          {result?.isSensitive && <p className="caption-sub">이 화면은 저장하지 않아요</p>}
          {goal && (
            <p className="caption-sub">
              하고 싶은 일: "{goal}"
              {answers.length > 0 && ` · ${answers.map((a) => a.a).join(' · ')}`}
            </p>
          )}
          {/* 되묻는 중이거나, 다 끝난 뒤 완료 화면으로 넘어가는 동안에는 버튼 숨기기 */}
          {!result?.done && !choice && (
            <>
              <AskButton onAsk={onAsk} disabled={busy} />
              <div className="caption-actions">{actions}</div>
            </>
          )}
        </>
      )}
      {(mockReason ?? result?.mockReason) === 'no-key' && (
        <p className="caption-sub caption-warn">AI 키를 찾지 못해 체험 응답이 나왔어요 (.env 확인 후 서버 재시작)</p>
      )}
      {notice && <p className="caption-sub caption-warn">원인: {notice}</p>}
    </section>
  );
}

// 지금 몇 단계인지: 카메라·사진 화면 공통
export function StepCard({ result, inline = false }) {
  if (!result) return null;
  const stepIndex = result.stepIndex ?? 1;
  const totalSteps = Math.max(result.totalSteps ?? 4, stepIndex);
  return (
    <div className={`step-card ${inline ? 'step-card--inline' : ''}`}>
      <b>
        {stepIndex} / {totalSteps} 단계{result.step ? ` · ${result.step}` : ''}
      </b>
      <div className="step-bar" aria-hidden="true">
        {Array.from({ length: totalSteps }, (_, i) => (
          <span key={i} className={i + 1 < stepIndex ? 'is-done' : i + 1 === stepIndex ? 'is-now' : ''} />
        ))}
      </div>
    </div>
  );
}

// 안내 문장 속 버튼 이름을 강조
export function Highlighted({ text, target }) {
  if (!target || !text || !text.includes(target)) return text;
  const [before, ...rest] = text.split(target);
  return (
    <>
      {before}
      <mark className="hl">{target}</mark>
      {rest.join(target)}
    </>
  );
}

// "4,500원" → "4,500원이에요", "오천 원" → "오천 원이에요", 받침 없는 말 → "예요", 숫자로 끝나면 "입니다"
function withCopula(word) {
  const code = word.charCodeAt(word.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) {
    return (code - 0xac00) % 28 ? `${word}이에요` : `${word}예요`;
  }
  return `${word}입니다`;
}

// 안내를 읽을 때 결제 금액도 같이 읽기 (한국어 설정일 때)
export function lineFor(result, lang) {
  if (!result) return '';
  if (result.payment?.amount && lang === 'ko') {
    const label = result.payment.kind === '송금' ? '보내는 돈은' : '결제 금액은';
    return `${result.instruction}. ${label} ${withCopula(result.payment.amount.trim())}`;
  }
  if (result.locateFailed && lang === 'ko') {
    return result.roughBox
      ? `${result.instruction}. 표시한 근처에 있어요. 글자를 찾아 눌러주세요`
      : `${result.instruction}. 정확한 위치는 찾지 못했어요. 화면에서 글자를 찾아 눌러주세요`;
  }
  return result.instruction;
}

// 되물은 질문에 대한 답을 기록 (같은 질문이면 새 답으로 바꿈)
export function addAnswer(list, question, answer) {
  return [...list.filter((x) => x.q !== question), { q: question, a: answer }];
}
