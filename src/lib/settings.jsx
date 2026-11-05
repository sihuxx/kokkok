import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { configureSpeech } from './speech.js';

// 안내 언어 (code: 서버에 보내는 값, speech: 음성 인식·합성 언어)
export const LANGS = [
  { code: 'ko', label: '한국어', speech: 'ko-KR' },
  { code: 'en', label: 'English', speech: 'en-US' },
  { code: 'zh', label: '中文', speech: 'zh-CN' },
  { code: 'ja', label: '日本語', speech: 'ja-JP' },
  { code: 'vi', label: 'Tiếng Việt', speech: 'vi-VN' },
];

export const FONT_SCALES = [
  { v: 1, label: '보통' },
  { v: 1.15, label: '크게' },
  { v: 1.3, label: '아주 크게' },
];

export const RATES = [
  { v: 0.75, label: '느리게' },
  { v: 0.9, label: '보통' },
  { v: 1.1, label: '빠르게' },
];

export function langInfo(code) {
  return LANGS.find((l) => l.code === code) || LANGS[0];
}

const DEFAULTS = { fontScale: 1, rate: 0.9, voice: true, lang: 'ko' };
const KEY = 'kokkok-settings';

function load() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return DEFAULTS;
  }
}

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(load);

  // 설정 저장 + 음성 옵션 반영
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 방문 동안만 유지
    }
    configureSpeech({ rate: settings.rate, enabled: settings.voice, lang: langInfo(settings.lang).speech });
  }, [settings]);

  const value = useMemo(
    () => ({ settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })) }),
    [settings],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  return useContext(SettingsContext);
}
