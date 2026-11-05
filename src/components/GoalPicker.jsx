import { useState } from 'react';
import { speechSupported } from '../lib/speech.js';
import AskButton from './AskButton.jsx';

// 하고 싶은 일을 아직 안 정했을 때: AI가 화면을 보고 추천한 일 중에 고르거나 직접 말하기
export default function GoalPicker({ suggest, busy, error, onPick }) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');

  let title = '무엇을 하실 건가요?';
  if (error) title = error;
  else if (busy && !suggest) title = '화면을 보고 있어요…';
  else if (suggest?.greeting) title = suggest.greeting;

  return (
    <div className="picker">
      {suggest?.place && <span className="place-chip">{suggest.place}</span>}
      <p className="caption-text picker-title" key={title}>
        {title}
      </p>

      {suggest?.suggestions?.length > 0 && (
        <div className="picker-chips">
          {suggest.suggestions.map((s) => (
            <button key={s} type="button" className="picker-chip" onClick={() => onPick(s)} disabled={busy}>
              {s}
            </button>
          ))}
        </div>
      )}

      <AskButton
        onAsk={onPick}
        disabled={busy}
        label="직접 말하기"
        typeLabel="직접 적기"
        placeholder="예: 콜라 한 잔 주문하기"
      />

      {speechSupported &&
        (typing ? (
          <form
            className="ask-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) onPick(text.trim());
            }}
          >
            <label htmlFor="goal-type" className="sr-only">
              하고 싶은 일
            </label>
            <input
              id="goal-type"
              className="text-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="예: 콜라 한 잔 주문하기"
              autoFocus
            />
            <button type="submit" className="btn btn-primary btn-sm">
              시작
            </button>
          </form>
        ) : (
          <button type="button" className="link-btn" onClick={() => setTyping(true)}>
            글자로 입력하기
          </button>
        ))}
    </div>
  );
}
