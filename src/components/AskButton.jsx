import { useEffect, useState } from 'react';
import { speechSupported, useSpeechRecognition } from '../lib/speech.js';
import { langInfo, useSettings } from '../lib/settings.jsx';
import { MicIcon } from './Icons.jsx';

// 안내 중에 "카드 어디 넣어?"처럼 말로 물어보는 버튼
export default function AskButton({ onAsk, disabled, label = '말로 물어보기', typeLabel = '글자로 물어보기', placeholder = '예: 카드 어디 넣어요?' }) {
  const { settings } = useSettings();
  const { start, stop, listening, transcript, setTranscript } = useSpeechRecognition({
    lang: langInfo(settings.lang).speech,
  });
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');

  // 말이 끝나면 질문 보내기
  useEffect(() => {
    if (!listening && transcript) {
      onAsk(transcript);
      setTranscript('');
    }
  }, [listening, transcript, onAsk, setTranscript]);

  // 음성 인식이 안 되는 브라우저는 글자로 묻기
  if (!speechSupported) {
    if (!typing) {
      return (
        <button type="button" className="btn btn-ask" onClick={() => setTyping(true)} disabled={disabled}>
          <MicIcon size={26} />
          {typeLabel}
        </button>
      );
    }
    return (
      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          onAsk(text.trim());
          setText('');
          setTyping(false);
        }}
      >
        <label htmlFor="ask-input" className="sr-only">
          궁금한 점
        </label>
        <input
          id="ask-input"
          className="text-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          autoFocus
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={disabled}>
          묻기
        </button>
      </form>
    );
  }

  return (
    <button
      type="button"
      className={`btn btn-ask ${listening ? 'is-on' : ''}`}
      onClick={listening ? stop : start}
      disabled={disabled && !listening}
    >
      <MicIcon size={26} />
      {listening ? transcript || '듣고 있어요…' : label}
    </button>
  );
}
