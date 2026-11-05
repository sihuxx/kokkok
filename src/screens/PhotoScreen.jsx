import { useCallback, useRef, useState } from 'react';
import { analyzeScreen, askScreen, suggestScreen } from '../lib/api.js';
import { speak, speakUi } from '../lib/speech.js';
import { useSettings } from '../lib/settings.jsx';
import { fileToJpeg } from '../lib/image.js';
import { boxToRectOnImage } from '../lib/geometry.js';
import { PhotoIcon } from '../components/Icons.jsx';
import PaymentCard from '../components/PaymentCard.jsx';
import GoalPicker from '../components/GoalPicker.jsx';
import GuidePanel, { Highlighted, lineFor } from '../components/GuidePanel.jsx';

const RETRY = '괜찮아요, 사진을 한 번 더 올려주세요';

const TIPS = [
  '화면 전체가 다 보이게 찍어주세요',
  '불빛이 반사되지 않게 살짝 비스듬히',
  '폰 앱은 화면 캡처를 올리면 가장 정확해요',
];

// 사진으로 물어보기: 앱 화면 캡처나 키오스크 사진을 올리면 같은 방식으로 안내
// 하고 싶은 일(goal)이 없으면: 사진을 보고 AI가 할 만한 일을 추천
export default function PhotoScreen({ goal: initialGoal = '', onDone, onHome }) {
  const { settings } = useSettings();
  const imgRef = useRef(null);
  const fileRef = useRef(null);
  const modeRef = useRef('same'); // 'next': 다음 화면 사진 | 'same': 같은 단계 다시
  const historyRef = useRef([]);
  const doneRef = useRef(false); // 완료 화면 이동은 한 번만
  const goalRef = useRef(initialGoal);
  const [goal, setGoal] = useState(initialGoal);
  const [suggest, setSuggest] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [askBox, setAskBox] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [, setTick] = useState(0);

  const run = useCallback(async (task) => {
    setBusy(true);
    setError('');
    try {
      await task();
      setNotice('');
    } catch (e) {
      setError(RETRY);
      setNotice(e.message);
      speakUi(RETRY);
    } finally {
      setBusy(false);
    }
  }, []);

  const analyzePhoto = useCallback(
    (p) =>
      run(async () => {
        setAnswer(null);
        setAskBox(null);
        const next = await analyzeScreen({ image: p.base64, goal: goalRef.current, history: historyRef.current, lang: settings.lang });
        setResult(next);
        speak(lineFor(next, settings.lang));
        if (next.done && !doneRef.current) {
          doneRef.current = true;
          setTimeout(onDone, 1800);
        }
      }),
    [run, onDone, settings.lang],
  );

  const suggestPhoto = useCallback(
    (p) =>
      run(async () => {
        const s = await suggestScreen({ image: p.base64, lang: settings.lang });
        setSuggest(s);
        speak(s.greeting);
      }),
    [run, settings.lang],
  );

  const pick = (mode) => {
    modeRef.current = mode;
    fileRef.current?.click();
  };

  const handleFile = async (file) => {
    if (!file) return;
    if (modeRef.current === 'next' && result && !result.done) {
      historyRef.current = [...historyRef.current, { step: result.step, instruction: result.instruction }];
    }
    try {
      const p = await fileToJpeg(file);
      setPhoto(p);
      if (goalRef.current) analyzePhoto(p);
      else suggestPhoto(p);
    } catch {
      setError('이 사진은 열 수 없어요. 다른 사진을 골라주세요');
    }
  };

  const pickGoal = (g) => {
    goalRef.current = g;
    setGoal(g);
    if (photo) analyzePhoto(photo);
  };

  const ask = useCallback(
    (question) => {
      if (!photo) return;
      run(async () => {
        const r = await askScreen({ image: photo.base64, goal: goalRef.current, question, lang: settings.lang });
        setAnswer({ question, answer: r.answer });
        setAskBox(r.box_2d);
        speak(r.answer);
      });
    },
    [photo, run, settings.lang],
  );

  const box = askBox || result?.box_2d;
  const rect = box && !result?.isSensitive ? boxToRectOnImage(box, imgRef.current) : null;

  let caption;
  if (error) caption = error;
  else if (busy && !result) caption = '사진을 보고 있어요…';
  else if (result) caption = <Highlighted text={result.instruction} target={result.target} />;
  else caption = '사진을 올려주세요';

  return (
    <main className={`screen photo ${photo ? 'photo--has' : 'photo--empty'}`}>
      <header className="photo-head">
        <button type="button" className="back-btn back-btn--inline" onClick={onHome}>
          ← 홈
        </button>
        <h1 className="title-lg">사진으로 물어보기</h1>
      </header>

      {!photo ? (
        <>
          <div
            className={`dropzone ${dragging ? 'is-drag' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              modeRef.current = 'same';
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            <span className="dropzone-icon">
              <PhotoIcon size={48} />
            </span>
            <p className="dropzone-title">키오스크 사진이나 앱 화면 캡처를 올려주세요</p>
            <button type="button" className="btn btn-primary dropzone-btn" onClick={() => pick('same')}>
              사진 고르기
            </button>
            <p className="dropzone-hint">PC에서는 사진을 여기로 끌어다 놓아도 돼요</p>
            {error && <p className="caption-warn">{error}</p>}
          </div>

          <aside className="tips">
            <h2 className="tips-title">이렇게 찍으면 더 정확해요</h2>
            <ol>
              {TIPS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
          </aside>
        </>
      ) : (
        <>
          <div className="photo-stage">
            <img ref={imgRef} src={photo.dataUrl} alt="올린 화면 사진" onLoad={() => setTick((n) => n + 1)} />
            {busy && <div className="scan-frame scan-frame--photo" aria-hidden="true" />}
            {rect && !busy && <div className="marker marker--photo" style={rect} aria-hidden="true" />}
          </div>
          <div className="photo-side">
            {result?.payment && !answer && <PaymentCard payment={result.payment} mock={result.mock} />}
            <GuidePanel
              caption={caption}
              result={result}
              answer={answer}
              goal={goal}
              busy={busy}
              notice={notice}
              mockReason={(result || suggest)?.mockReason}
              onAsk={ask}
              onReplay={(text) => speak(text || lineFor(result, settings.lang), { force: true })}
              picker={!goal ? <GoalPicker suggest={suggest} busy={busy} error={error} onPick={pickGoal} /> : null}
              actions={
                <>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => pick('next')} disabled={busy}>
                    다음 화면 올리기
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => pick('same')} disabled={busy}>
                    다시 고르기
                  </button>
                </>
              }
            />
          </div>
        </>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          handleFile(f);
        }}
      />
    </main>
  );
}
