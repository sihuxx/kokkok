import { useCallback, useRef, useState } from 'react';
import { analyzeScreen, askScreen } from '../lib/api.js';
import { speak, speakUi } from '../lib/speech.js';
import { useSettings } from '../lib/settings.jsx';
import { fileToJpeg } from '../lib/image.js';
import { boxToRectOnImage } from '../lib/geometry.js';
import { PhotoIcon } from '../components/Icons.jsx';
import PaymentCard from '../components/PaymentCard.jsx';
import GuidePanel, { Highlighted, lineFor } from '../components/GuidePanel.jsx';

const RETRY = '괜찮아요, 사진을 한 번 더 올려주세요';

// 사진으로 물어보기: 앱 화면 캡처나 키오스크 사진을 올리면 같은 방식으로 안내
export default function PhotoScreen({ goal, onDone, onHome }) {
  const { settings } = useSettings();
  const imgRef = useRef(null);
  const fileRef = useRef(null);
  const modeRef = useRef('same'); // 'next': 다음 화면 사진 | 'same': 같은 단계 다시
  const historyRef = useRef([]);
  const doneRef = useRef(false); // 완료 화면 이동은 한 번만
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [askBox, setAskBox] = useState(null);
  const [error, setError] = useState('');
  const [, setTick] = useState(0);

  const analyzePhoto = useCallback(
    async (p) => {
      setBusy(true);
      setError('');
      setAnswer(null);
      setAskBox(null);
      try {
        const next = await analyzeScreen({ image: p.base64, goal, history: historyRef.current, lang: settings.lang });
        setResult(next);
        speak(lineFor(next, settings.lang));
        if (next.done && !doneRef.current) {
          doneRef.current = true;
          setTimeout(onDone, 1800);
        }
      } catch {
        setError(RETRY);
        speakUi(RETRY);
      } finally {
        setBusy(false);
      }
    },
    [goal, onDone, settings.lang],
  );

  const pick = (mode) => {
    modeRef.current = mode;
    fileRef.current?.click();
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (modeRef.current === 'next' && result && !result.done) {
      historyRef.current = [...historyRef.current, { step: result.step, instruction: result.instruction }];
    }
    try {
      const p = await fileToJpeg(file);
      setPhoto(p);
      analyzePhoto(p);
    } catch {
      setError('이 사진은 열 수 없어요. 다른 사진을 골라주세요');
    }
  };

  const ask = useCallback(
    async (question) => {
      if (!photo || busy) return;
      setBusy(true);
      try {
        const r = await askScreen({ image: photo.base64, goal, question, lang: settings.lang });
        setAnswer({ question, answer: r.answer });
        setAskBox(r.box_2d);
        speak(r.answer);
      } catch {
        setAnswer({ question, answer: RETRY });
      } finally {
        setBusy(false);
      }
    },
    [photo, busy, goal, settings.lang],
  );

  const box = askBox || result?.box_2d;
  const rect = box && !result?.isSensitive ? boxToRectOnImage(box, imgRef.current) : null;

  let caption;
  if (error) caption = error;
  else if (busy && !result) caption = '사진을 보고 있어요…';
  else if (result) caption = <Highlighted text={result.instruction} target={result.target} />;
  else caption = '사진을 올려주세요';

  return (
    <main className="screen photo">
      <header className="photo-head">
        <h1 className="title-lg">사진으로 물어보기</h1>
        <p className="caption-sub">앱 화면을 캡처하거나 키오스크를 찍은 사진을 올려주세요</p>
      </header>

      {!photo ? (
        <>
          <button type="button" className="upload" onClick={() => pick('same')}>
            <PhotoIcon size={56} />
            <span>사진 고르기</span>
          </button>
          {error && <p className="hint">{error}</p>}
          <div className="stack bottom">
            <button type="button" className="btn btn-ghost" onClick={onHome}>
              처음으로
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="photo-stage">
            <img ref={imgRef} src={photo.dataUrl} alt="올린 화면 사진" onLoad={() => setTick((n) => n + 1)} />
            {busy && <div className="scan-frame scan-frame--photo" aria-hidden="true" />}
            {rect && !busy && <div className="marker marker--photo" style={rect} aria-hidden="true" />}
          </div>
          {result?.payment && !answer && <PaymentCard payment={result.payment} mock={result.mock} />}
          <GuidePanel
            caption={caption}
            result={result}
            answer={answer}
            goal={goal}
            busy={busy}
            onAsk={ask}
            onReplay={(text) => speak(text || lineFor(result, settings.lang), { force: true })}
            actions={
              <>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => pick('next')} disabled={busy}>
                  다음 화면 올리기
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => pick('same')} disabled={busy}>
                  다시 고르기
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={onHome}>
                  처음으로
                </button>
              </>
            }
          />
        </>
      )}

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
    </main>
  );
}
