import { FONT_SCALES, LANGS, RATES, useSettings } from '../lib/settings.jsx';
import { speak } from '../lib/speech.js';

const SAMPLE = {
  ko: '오른쪽 아래 주문하기를 눌러주세요',
  en: 'Please tap Order at the bottom right.',
  zh: '请点击右下角的“下单”。',
  ja: '右下の「注文する」を押してください。',
  vi: 'Vui lòng nhấn nút Đặt hàng ở góc dưới bên phải.',
};

function Segment({ id, label, options, value, onChange }) {
  return (
    <fieldset className="seg" aria-labelledby={id}>
      <legend id={id} className="label">
        {label}
      </legend>
      <div className="seg-row">
        {options.map((o) => (
          <button
            key={String(o.v)}
            type="button"
            className={`seg-item ${value === o.v ? 'is-on' : ''}`}
            aria-pressed={value === o.v}
            onClick={() => onChange(o.v)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// 보기 설정: 글씨 크기, 말 속도, 음성 안내, 안내 언어
export default function SettingsScreen({ onBack, onAbout }) {
  const { settings, update } = useSettings();

  return (
    <main className="screen settings">
      <div className="settings-head">
        <button type="button" className="back-btn back-btn--inline" onClick={onBack}>
          ← 홈
        </button>
        <h1 className="title-lg">설정</h1>
      </div>
      <Segment id="seg-font" label="글씨 크기" options={FONT_SCALES} value={settings.fontScale} onChange={(v) => update({ fontScale: v })} />
      <Segment id="seg-rate" label="말 속도" options={RATES} value={settings.rate} onChange={(v) => update({ rate: v })} />
      <Segment
        id="seg-voice"
        label="음성 안내"
        options={[
          { v: true, label: '켜기' },
          { v: false, label: '끄기' },
        ]}
        value={settings.voice}
        onChange={(v) => update({ voice: v })}
      />
      <Segment
        id="seg-lang"
        label="안내 언어"
        options={LANGS.map((l) => ({ v: l.code, label: l.label }))}
        value={settings.lang}
        onChange={(v) => update({ lang: v })}
      />
      <p className="hint">안내 언어를 바꾸면 AI 안내 문장, 음성, 말하기 인식이 그 언어로 바뀌어요</p>

      <div className="stack bottom">
        <button type="button" className="btn btn-outline" onClick={() => speak(SAMPLE[settings.lang], { force: true })}>
          미리 들어보기
        </button>
        <button type="button" className="btn btn-primary" onClick={onBack}>
          저장하고 돌아가기
        </button>
        <button type="button" className="link-btn" onClick={onAbout}>
          콕콕 소개 다시 보기
        </button>
      </div>
    </main>
  );
}
