import AskButton from './AskButton.jsx';

// 화면 아래(PC는 오른쪽) 자막 영역
// - picker 가 있으면: 하고 싶은 일 고르기 화면
// - 없으면: 안내 자막(또는 질문에 대한 답) + 물어보기 + 버튼들
// - notice: AI 연결 문제처럼 사용자가 알아야 할 원인
export default function GuidePanel({ caption, result, answer, goal, busy, onReplay, onAsk, actions, picker, notice, mockReason }) {
  return (
    <section className={`caption ${result?.isSensitive ? 'caption--safe' : ''}`} aria-live="polite">
      {picker || (
        <>
          {answer ? (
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
          {result?.isSensitive && <p className="caption-sub">이 화면은 저장하지 않아요</p>}
          {goal && <p className="caption-sub">하고 싶은 일: "{goal}"</p>}
          {/* 다 끝난 뒤 완료 화면으로 넘어가는 동안에는 버튼 숨기기 */}
          {!result?.done && (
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
