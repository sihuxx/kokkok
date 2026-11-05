import { useCallback, useEffect, useRef, useState } from 'react';

const Recognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export const speechSupported = Boolean(Recognition);

// 보기 설정에서 바꾸는 음성 옵션 (settings.jsx 가 configureSpeech 로 갱신)
const config = { rate: 0.9, enabled: true, lang: 'ko-KR' };

export function configureSpeech(next) {
  Object.assign(config, next);
}

// 음성 인식 훅: 말하는 동안 중간 결과(interim)도 자막으로 보여주기
export function useSpeechRecognition({ lang = 'ko-KR' } = {}) {
  const recRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');

  const start = useCallback(() => {
    if (!Recognition) {
      setError('unsupported');
      return;
    }
    setError('');
    setTranscript('');
    stopSpeaking(); // 안내 음성이 마이크에 섞이지 않게
    const rec = new Recognition();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      let text = '';
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
      setTranscript(text.trim());
    };
    rec.onerror = (e) => setError(e.error || 'error');
    rec.onend = () => setListening(false);
    recRef.current = rec;
    rec.start();
    setListening(true);
  }, [lang]);

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  useEffect(() => () => recRef.current?.abort(), []);

  return { start, stop, listening, transcript, setTranscript, error };
}

// 음성 안내: 설정한 언어·속도로 읽기 (음성 끄기면 force 일 때만)
export function speak(text, { force = false } = {}) {
  if (typeof window === 'undefined' || !window.speechSynthesis || !text) return;
  if (!config.enabled && !force) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = config.lang;
  u.rate = config.rate;
  const prefix = config.lang.slice(0, 2);
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.startsWith(prefix));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}

// 화면 문구처럼 한국어로만 준비된 안내는 한국어 설정일 때만 읽기
export function speakUi(text) {
  if (config.lang.startsWith('ko')) speak(text);
}

export function stopSpeaking() {
  if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
}
