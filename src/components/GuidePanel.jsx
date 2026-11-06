import AskButton from './AskButton.jsx';

// 기다리는 동안 보여줄 문구
const STAGE_TEXT = {
  read: '화면을 읽고 있어요…',
  locate: '누를 곳을 정확히 찾고 있어요…',
};

// 화면 아래(PC는 오른쪽) 자막 영역
// - picker 가 있으면: 하고 싶은 일 고르기 화면
// - result.choice 가 있으면: 콕콕이 되묻는 질문(메뉴·결제 방법 등)과 선택지
// - 없으면: 안내 자막(또는 질문에 대한 답) + 물어보기 + 버튼들
// - notice: AI 연결 문제처럼 사용자가 알아야 할 원인
export default function GuidePanel({
  caption, result, answer, goal, answers = [], busy, stage, onReplay, onAsk, onChoose, actions, picker, notice, mockReason, extra,
}) {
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
          ) : answer ? (
            <div className="answer">
              <span className="caption-sub">질문: "{answer.question}"</span>
              <button type="button" className="caption-text" onClick={() => onReplay(answer.answer)} aria-label="답 다시 듣기">
                {answer.answer}
              </button>
            </div>
          ) : (
            <button
              key={result?.instruction || (typeof caption === 'string' ? caption : 'caption')}
              type="button"
              className="caption-text"
              onClick={() => onReplay()}
              aria-label="안내 다시 듣기"
            >
              {caption}
            </button>
          )}
          {busy && stage && (
            <p className="caption-sub busy-line">
              <span className="busy-dot" aria-hidden="true" />
              {STAGE_TEXT[stage]}
            </p>
          )}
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
  return result.instruction;
}

// 되물은 질문에 대한 답을 기록 (같은 질문이면 새 답으로 바꿈)
export function addAnswer(list, question, answer) {
  return [...list.filter((x) => x.q !== question), { q: question, a: answer }];
}
