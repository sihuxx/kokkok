import { useCallback, useEffect, useRef, useState } from 'react';
import { analyzeScreen, askScreen, suggestScreen } from '../lib/api.js';
import { speak, speakUi } from '../lib/speech.js';
import { useSettings } from '../lib/settings.jsx';
import { fileToJpeg } from '../lib/image.js';
import { boxToRectOnImage } from '../lib/geometry.js';
import { PhotoIcon } from '../components/Icons.jsx';
import PaymentCard from '../components/PaymentCard.jsx';
import InsertGuide from '../components/InsertGuide.jsx';
import GoalPicker from '../components/GoalPicker.jsx';
import GuidePanel, { Highlighted, StepCard, addAnswer, lineFor } from '../components/GuidePanel.jsx';

const RETRY = '괜찮아요, 사진을 한 번 더 올려주세요';

const TIPS = [
  '화면 전체가 다 보이게 찍어주세요',
  '불빛이 반사되지 않게 살짝 비스듬히',
  '폰 앱은 화면 캡처를 올리면 가장 정확해요',
];

// 키오스크가 옆에 없어도 바로 체험할 수 있는 예시 화면 (public/samples, 직접 만든 가상 화면)
export const SAMPLES = [
  {
    id: 'cafe',
    label: '카페 주문',
    goal: '카페에서 음료 주문하기',
    match: /카페|커피|음료|라떼|주문/,
    files: ['cafe-1', 'cafe-2', 'cafe-3', 'cafe-4', 'cafe-5'],
  },
  {
    id: 'hosp',
    label: '병원 수납',
    goal: '병원에서 진료비 수납하기',
    match: /병원|수납|진료|접수/,
    files: ['hosp-1', 'hosp-2', 'hosp-3', 'hosp-4'],
  },
];

async function loadSample(name) {
  const res = await fetch(`/samples/${name}.jpg`);
  if (!res.ok) throw new Error('예시 사진을 불러오지 못했어요');
  return fileToJpeg(await res.blob());
}

// 사진으로 물어보기: 앱 화면 캡처나 키오스크 사진을 올리면 같은 방식으로 안내
// 하고 싶은 일(goal)이 없으면: 사진을 보고 AI가 할 만한 일을 추천
// demo: 심사위원 체험 ('cafe' | 'hosp') → 예시 화면을 바로 열고, 미리 맞춰둔 예시 응답으로 항상 같은 결과
export default function PhotoScreen({ goal: initialGoal = '', demo = '', onDone, onHome }) {
  const { settings } = useSettings();
  const mock = Boolean(demo);
  const imgRef = useRef(null);
  const fileRef = useRef(null);
  const modeRef = useRef('same'); // 'next': 다음 화면 사진 | 'same': 같은 단계 다시
  const historyRef = useRef([]);
  const doneRef = useRef(false); // 완료 화면 이동은 한 번만
  const goalRef = useRef(initialGoal);
  const answersRef = useRef([]);
  const resultRef = useRef(null);
  const [goal, setGoal] = useState(initialGoal);
  const [answers, setAnswers] = useState([]);
  const [sample, setSample] = useState(null); // { set, index } 예시 사진 체험 중
  const [suggest, setSuggest] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState('');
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
      setStage('');
    }
  }, []);

  const analyzePhoto = useCallback(
    (p) =>
      run(async () => {
        setAnswer(null);
        setAskBox(null);
        const next = await analyzeScreen({
          image: p.base64,
          goal: goalRef.current,
          history: historyRef.current,
          answers: answersRef.current,
          lang: settings.lang,
          onStage: setStage,
          mock,
        });
        resultRef.current = next;
        setResult(next);
        speak(lineFor(next, settings.lang));
        if (next.done && !doneRef.current) {
          doneRef.current = true;
          setTimeout(onDone, 1800);
        }
      }),
    [run, onDone, settings.lang, mock],
  );

  const suggestPhoto = useCallback(
    (p) =>
      run(async () => {
        setStage('read');
        const s = await suggestScreen({ image: p.base64, lang: settings.lang });
        setSuggest(s);
        speak(s.greeting);
      }),
    [run, settings.lang],
  );

  // 다음 화면으로 넘어갈 때: 지금 단계를 완료 기록에 추가 (되묻는 중이었으면 제외)
  const recordStep = () => {
    const r = resultRef.current;
    if (r && !r.done && !r.choice && !r.notFound) historyRef.current = [...historyRef.current, { step: r.step, instruction: r.instruction }];
  };

  const showPhoto = (p) => {
    setPhoto(p);
    if (goalRef.current) analyzePhoto(p);
    else suggestPhoto(p);
  };

  const pick = (mode) => {
    modeRef.current = mode;
    fileRef.current?.click();
  };

  const handleFile = async (file) => {
    if (!file) return;
    if (modeRef.current === 'next') recordStep();
    try {
      const p = await fileToJpeg(file);
      setSample(null);
      showPhoto(p);
    } catch {
      setError('이 사진은 열 수 없어요. 다른 사진을 골라주세요');
    }
  };

  // 예시 사진으로 체험: 하고 싶은 일이 예시와 다르면 예시에 맞는 일로 바꿈
  const startSample = async (set, index = 0) => {
    try {
      if (index === 0) {
        historyRef.current = [];
        answersRef.current = [];
        setAnswers([]);
        resultRef.current = null;
        setResult(null);
        if (!set.match.test(goalRef.current)) {
          goalRef.current = set.goal;
          setGoal(set.goal);
        }
      } else {
        recordStep();
      }
      const p = await loadSample(set.files[index]);
      setSample({ set, index });
      showPhoto(p);
    } catch (e) {
      setError(e.message);
    }
  };

  const pickGoal = (g) => {
    goalRef.current = g;
    setGoal(g);
    if (photo) analyzePhoto(photo);
  };

  // 콕콕이 되물은 질문에 답하기 → 같은 사진으로 다시 안내
  const choose = (option) => {
    const q = resultRef.current?.choice?.question || '';
    answersRef.current = addAnswer(answersRef.current, q, option);
    setAnswers(answersRef.current);
    if (photo) analyzePhoto(photo);
  };

  const ask = useCallback(
    (question) => {
      if (!photo) return;
      run(async () => {
        const r = await askScreen({ image: photo.base64, goal: goalRef.current, question, lang: settings.lang, onStage: setStage, mock });
        setAnswer({ question, answer: r.answer, target: r.target, locateFailed: Boolean(r.locateFailed) });
        setAskBox(r.box_2d);
        speak(r.answer);
      });
    },
    [photo, run, settings.lang, mock],
  );

  // 심사위원 체험: 들어오자마자 예시 화면 첫 장부터 시작
  const demoStarted = useRef(false);
  useEffect(() => {
    if (!demo || demoStarted.current) return;
    demoStarted.current = true;
    const set = SAMPLES.find((s) => s.id === demo) || SAMPLES[0];
    startSample(set);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo]);

  // 물어본 답을 보는 중에는 답과 관련된 곳만 표시 (못 찾았으면 이전 표시를 남기지 않음)
  const box = answer ? askBox : result?.box_2d;
  const rect = box && !result?.isSensitive ? boxToRectOnImage(box, imgRef.current) : null;
  const sampleLast = sample && sample.index === sample.set.files.length - 1;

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
        <h1 className="title-lg">{demo ? '심사위원 체험' : '사진으로 보여주기'}</h1>
        {goal && !photo && <p className="goal-line">하고 싶은 일: "{goal}"</p>}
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

          <div className="photo-aside">
            <section className="samples" aria-labelledby="samples-title">
              <h2 className="tips-title" id="samples-title">
                예시 화면으로 체험하기
              </h2>
              <div className="sample-list">
                {SAMPLES.map((s) => (
                  <button key={s.id} type="button" className="sample-btn" onClick={() => startSample(s)}>
                    <img src={`/samples/${s.files[0]}.jpg`} alt="" />
                    <span>
                      <b>{s.label}</b>
                      화면 {s.files.length}장으로 끝까지
                    </span>
                  </button>
                ))}
              </div>
            </section>
            <aside className="tips">
              <h2 className="tips-title">이렇게 찍으면 더 정확해요</h2>
              <ol>
                {TIPS.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </aside>
          </div>
        </>
      ) : (
        <>
          <div className="photo-stage">
            <img ref={imgRef} src={photo.dataUrl} alt="올린 화면 사진" onLoad={() => setTick((n) => n + 1)} />
            {busy && <div className="scan-frame scan-frame--photo" aria-hidden="true" />}
            {rect && !busy && <div className="marker marker--photo" style={rect} aria-hidden="true" />}
          </div>
          <div className="photo-side">
            {sample && (
              <span className="sample-badge">
                예시 화면 {sample.index + 1} / {sample.set.files.length} · {sample.set.label}
              </span>
            )}
            {goal && result && <StepCard result={result} inline />}
            {result?.payment && !answer && <PaymentCard payment={result.payment} mock={result.mock} />}
            {result?.insert && !answer && <InsertGuide kind={result.insert} hint={result.insertHint} />}
            <GuidePanel
              caption={caption}
              result={result}
              answer={answer}
              goal={goal}
              answers={answers}
              busy={busy}
              stage={stage}
              notice={notice}
              mockReason={(result || suggest)?.mockReason}
              onAsk={ask}
              onChoose={choose}
              onReplay={(text) => speak(text || lineFor(result, settings.lang), { force: true })}
              picker={!goal ? <GoalPicker suggest={suggest} busy={busy} error={error} onPick={pickGoal} /> : null}
              actions={
                sample ? (
                  <>
                    {sampleLast ? (
                      <button type="button" className="btn btn-primary btn-sm" onClick={onDone} disabled={busy}>
                        다 했어요
                      </button>
                    ) : (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => startSample(sample.set, sample.index + 1)} disabled={busy}>
                        다음 화면 보기
                      </button>
                    )}
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => startSample(sample.set, 0)} disabled={busy}>
                      처음부터
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => pick('next')} disabled={busy}>
                      다음 화면 올리기
                    </button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => pick('same')} disabled={busy}>
                      다시 고르기
                    </button>
                  </>
                )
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
