import AskButton from './AskButton.jsx';

// 화면 아래 자막 영역: 안내 자막(또는 질문에 대한 답) + 물어보기 + 버튼들
export default function GuidePanel({ caption, result, answer, goal, busy, onReplay, onAsk, actions }) {
  return (
    <section className={`caption ${result?.isSensitive ? 'caption--safe' : ''}`} aria-live="polite">
      {answer ? (
        <div className="answer">
          <span className="caption-sub">질문: "{answer.question}"</span>
          <button type="button" className="caption-text" onClick={() => onReplay(answer.answer)} aria-label="답 다시 듣기">
            {answer.answer}
          </button>
        </div>
      ) : (
        <button type="button" className="caption-text" onClick={() => onReplay()} aria-label="안내 다시 듣기">
          {caption}
        </button>
      )}
      {result?.isSensitive && <p className="caption-sub">이 화면은 저장하지 않아요</p>}
      {result?.mockReason === 'no-key' && (
        <p className="caption-sub caption-warn">AI 키를 찾지 못해 체험 응답이 나왔어요 (.env 확인 후 서버 재시작)</p>
      )}
      <p className="caption-sub">내 말: "{goal}"</p>
      <AskButton onAsk={onAsk} disabled={busy} />
      <div className="caption-actions">{actions}</div>
    </section>
  );
}

// 안내 문장 속 버튼 이름을 노란색으로 강조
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

// 안내를 읽을 때 결제 금액도 같이 읽기 (한국어 설정일 때)
export function lineFor(result, lang) {
  if (!result) return '';
  if (result.payment?.amount && lang === 'ko') {
    return `${result.instruction}. ${result.payment.kind === '송금' ? '보내는 돈은' : '결제 금액은'} ${result.payment.amount}예요`;
  }
  return result.instruction;
}
