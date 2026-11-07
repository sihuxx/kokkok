import { useCallback, useEffect, useRef, useState } from 'react';
import { captureFrame, useCamera } from '../lib/camera.js';
import { useFrameChange } from '../lib/frameChange.js';
import { analyzeScreen, askScreen, suggestScreen } from '../lib/api.js';
import { speak, speakUi } from '../lib/speech.js';
import { useSettings } from '../lib/settings.jsx';
import { boxToRect, boxToRectOnStill } from '../lib/geometry.js';
import { ArrowIcon } from '../components/Icons.jsx';
import PaymentCard from '../components/PaymentCard.jsx';
import InsertGuide from '../components/InsertGuide.jsx';
import GoalPicker from '../components/GoalPicker.jsx';
import GuidePanel, { Highlighted, StepCard, addAnswer, lineFor } from '../components/GuidePanel.jsx';

const RETRY = '괜찮아요, 화면을 한 번 더 비춰주세요';

// 카메라로 키오스크를 비추며 한 단계씩 안내받는 화면
// - 하고 싶은 일(goal)이 없으면: AI가 화면을 보고 할 만한 일을 추천
// - 누를 곳을 찾으면: 분석한 순간의 화면을 멈춰서 보여주고 그 위에 표시
//   (폰이 흔들려도 표시가 엉뚱한 곳을 가리키지 않게)
// - 폰을 움직이면: 다시 실시간 화면 → 멈추면 다시 분석
export default function GuideScreen({ goal: initialGoal = '', onDone, onHome }) {
  const { settings } = useSettings();
  const videoRef = useRef(null);
  const stillRef = useRef(null); // 멈춰서 보여주는 화면
  const camera = useCamera(videoRef);
  const [goal, setGoal] = useState(initialGoal);
  const [answers, setAnswers] = useState([]);
  const [suggest, setSuggest] = useState(null);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState('');
  const [result, setResult] = useState(null);
  const [answer, setAnswer] = useState(null); // 말로 물어본 질문과 답
  const [askBox, setAskBox] = useState(null); // 답과 관련된 표시 위치
  const [rough, setRough] = useState(null); // 정확한 위치를 찾는 동안 먼저 보여줄 대략 위치
  const [still, setStill] = useState(''); // 분석한 순간의 화면 (data URL)
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(''); // AI 연결 문제 원인
  const [, setTick] = useState(0); // 화면 크기 바뀔 때 표시 위치 다시 계산
  const goalRef = useRef(initialGoal);
  const answersRef = useRef([]);
  const historyRef = useRef([]);
  const resultRef = useRef(null);
  const busyRef = useRef(false);
  const doneRef = useRef(false); // 완료 화면 이동은 한 번만

  // 공통: 바쁜 상태 관리 + 실패 시 원인 표시
  const run = useCallback(async (task) => {
    if (busyRef.current || doneRef.current || !videoRef.current) return;
    const image = captureFrame(videoRef.current);
    if (!image) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    setRough(null);
    try {
      await task(image);
      setNotice('');
    } catch (e) {
      setError(RETRY);
      setNotice(e.message);
      speakUi(RETRY);
    } finally {
      busyRef.current = false;
      setBusy(false);
      setStage('');
      setRough(null);
    }
  }, []);

  // 대략 위치를 받으면: 분석 중인 화면을 멈춰 보여주고 그 위에 흐린 표시
  const roughFor = (image) => (b) => {
    setStill(`data:image/jpeg;base64,${image}`);
    setRough(b);
  };

  // 하고 싶은 일을 아직 안 정했을 때: 화면을 보고 할 만한 일 추천
  const suggestNow = useCallback(
    () =>
      run(async (image) => {
        setStage('read');
        const s = await suggestScreen({ image, lang: settings.lang });
        setSuggest(s);
        speak(s.greeting);
      }),
    [run, settings.lang],
  );

  // advance: 사용자가 버튼을 눌러 화면이 바뀐 경우 → 지금 단계를 완료 기록에 추가
  const analyze = useCallback(
    ({ advance = false } = {}) =>
      run(async (image) => {
        const prev = resultRef.current;
        if (advance && prev && !prev.done && !prev.choice && !prev.notFound && !prev.recover) {
          historyRef.current = [
            ...historyRef.current,
            { step: resultRef.current.step, instruction: resultRef.current.instruction },
          ];
        }
        const next = await analyzeScreen({
          image,
          goal: goalRef.current,
          history: historyRef.current,
          answers: answersRef.current,
          lang: settings.lang,
          onStage: setStage,
          onRough: roughFor(image),
        });
        resultRef.current = next;
        setResult(next);
        setStill(`data:image/jpeg;base64,${image}`);
        setAnswer(null);
        setAskBox(null);
        speak(lineFor(next, settings.lang));
        if (next.done && !doneRef.current) {
          doneRef.current = true;
          setTimeout(onDone, 1800);
        }
      }),
    [run, onDone, settings.lang],
  );

  // 말로 물어보기: 지금 화면을 보며 질문에 답하기
  const ask = useCallback(
    (question) =>
      run(async (image) => {
        const r = await askScreen({ image, goal: goalRef.current, question, history: historyRef.current, answers: answersRef.current, lang: settings.lang, onStage: setStage, onRough: roughFor(image) });
        setAnswer({ question, answer: r.answer, target: r.target, locateFailed: Boolean(r.locateFailed), roughBox: r.roughBox });
        setAskBox(r.box_2d);
        setStill(`data:image/jpeg;base64,${image}`);
        speak(r.answer);
      }),
    [run, settings.lang],
  );

  // 잘못 눌렀어요: 지금 화면에서 되돌아가는 버튼 안내
  // 방금 "다음 단계"로 기록된 것은 실제로는 못 한 거라 기록에서 빼기 (두 번 눌러도 한 번만)
  const recover = useCallback(
    () =>
      run(async (image) => {
        const prev = resultRef.current;
        if (!prev?.recover && historyRef.current.length) historyRef.current = historyRef.current.slice(0, -1);
        const r = await analyzeScreen({
          image,
          goal: goalRef.current,
          history: historyRef.current,
          answers: answersRef.current,
          lang: settings.lang,
          onStage: setStage,
          onRough: roughFor(image),
          recover: true,
        });
        // 단계 표시는 그대로 두고 "되돌아가기"만 보여줌
        const next = { ...r, recover: true, done: false, stepIndex: prev?.stepIndex ?? r.stepIndex, totalSteps: prev?.totalSteps ?? r.totalSteps };
        resultRef.current = next;
        setResult(next);
        setStill(`data:image/jpeg;base64,${image}`);
        setAnswer(null);
        setAskBox(null);
        speak(lineFor(next, settings.lang));
      }),
    [run, settings.lang],
  );

  // 콕콕이 되물은 질문(메뉴, 결제 방법 등)에 답하기 → 같은 단계를 다시 안내
  const choose = (option) => {
    const q = resultRef.current?.choice?.question || '';
    answersRef.current = addAnswer(answersRef.current, q, option);
    setAnswers(answersRef.current);
    analyze();
  };

  const pickGoal = (g) => {
    goalRef.current = g;
    setGoal(g);
    analyze();
  };

  // 카메라가 켜지면: 하고 싶은 일이 있으면 바로 안내, 없으면 추천부터
  useEffect(() => {
    if (camera !== 'ready') return undefined;
    speakUi('키오스크 화면을 비춰주세요');
    const t = setTimeout(() => (goalRef.current ? analyze() : suggestNow()), 1200);
    return () => clearTimeout(t);
  }, [camera, analyze, suggestNow]);

  // 화면이 바뀌고 멈추면 → 다음 단계 자동 분석 (하고 싶은 일을 정한 뒤, 되묻는 중이 아닐 때)
  useFrameChange(videoRef, () => analyze({ advance: true }), {
    enabled: camera === 'ready' && Boolean(goal) && !result?.done && !result?.choice,
    onMotion: setMoving,
  });

  // 표시 위치 다시 계산: 창 크기뿐 아니라 카메라 칸 크기가 바뀔 때마다
  // (폰에서는 아래 자막이 길어지면 카메라 칸이 줄어들어서, 이걸 안 하면 표시가 어긋남)
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    const video = videoRef.current;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(bump) : null;
    if (ro && video) ro.observe(video);
    window.addEventListener('resize', bump);
    video?.addEventListener('resize', bump); // 카메라 해상도가 바뀔 때
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', bump);
      video?.removeEventListener('resize', bump);
    };
  }, []);

  // 멈춘 화면 위에 그릴 때는 그 사진 크기로, 아직 사진이 준비 전이면 영상 크기로 계산
  const toRect = (b) => (stillRef.current?.naturalWidth ? boxToRectOnStill(b, stillRef.current) : boxToRect(b, videoRef.current));

  // 물어본 답을 보는 중에는 답과 관련된 곳만 표시 (못 찾았으면 이전 표시를 남기지 않음)
  const box = answer ? askBox : result?.box_2d;
  const rect = box && !busy && !result?.isSensitive && !moving ? toRect(box) : null;
  // 대략 위치: 찾는 중이면 방금 받은 것, 다 찾았는데 정확한 자리를 못 찾았으면 결과에 남은 것
  const roughBox = busy ? rough : answer ? answer.roughBox : result?.roughBox;
  const roughRect = !rect && roughBox && !moving ? toRect(roughBox) : null;
  const showStill = Boolean((rect || roughRect) && still);
  const showDirection = result && !result.target && result.direction && !answer;

  let caption;
  if (camera === 'denied') caption = '카메라 사용을 허용해주세요';
  else if (camera === 'unsupported') caption = '이 브라우저에서는 카메라를 쓸 수 없어요';
  else if (error) caption = error;
  else if (busy && !result) caption = '화면을 보고 있어요…';
  else if (result) caption = <Highlighted text={result.instruction} target={result.target} />;
  else caption = '키오스크 화면을 비춰주세요';

  const cameraProblem = camera === 'denied' || camera === 'unsupported';

  return (
    <main className="screen guide">
      <div className="camera">
        <video ref={videoRef} className="camera-video" playsInline muted autoPlay />
        {still && (
          <img
            ref={stillRef}
            className={`camera-still ${showStill ? 'is-on' : ''}`}
            src={still}
            alt=""
            aria-hidden="true"
            onLoad={() => setTick((n) => n + 1)}
          />
        )}

        <button type="button" className="back-btn back-btn--float" onClick={onHome}>
          ← 홈
        </button>

        {goal && result && <StepCard result={result} />}

        {showStill && <span className="still-chip">화면을 멈춰서 보여드려요 · 표시된 곳을 누르세요</span>}
        {moving && goal && result && !busy && <span className="still-chip">움직이는 중이에요 · 멈추면 다시 찾아드려요</span>}

        {busy && <div className="scan-frame" aria-hidden="true" />}
        {rect && <div className="marker" style={rect} aria-hidden="true" />}
        {roughRect && <div className="marker-rough" style={roughRect} aria-hidden="true" />}

        {showDirection && !busy && (
          <div className="direction" aria-hidden="true">
            <ArrowIcon direction={['up', 'down', 'left', 'right'].includes(result.direction) ? result.direction : 'down'} />
          </div>
        )}

        {!answer && (result?.payment || result?.insert) && (
          <div className="pay-float">
            {result.payment && <PaymentCard payment={result.payment} mock={result.mock} />}
            {result.insert && <InsertGuide kind={result.insert} hint={result.insertHint} />}
          </div>
        )}
      </div>

      <GuidePanel
        caption={caption}
        result={result}
        answer={answer}
        goal={goal}
        answers={answers}
        busy={busy}
        stage={stage}
        rough={Boolean(rough)}
        notice={notice}
        mockReason={(result || suggest)?.mockReason}
        onAsk={ask}
        onChoose={choose}
        onReplay={(text) => speak(text || lineFor(result, settings.lang), { force: true })}
        picker={!goal && !cameraProblem ? <GoalPicker suggest={suggest} busy={busy} error={error} onPick={pickGoal} /> : null}
        actions={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => analyze({ advance: true })} disabled={busy}>
              눌렀어요
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => analyze()} disabled={busy}>
              다시 보기
            </button>
            <button type="button" className="btn btn-outline btn-sm btn-oops" onClick={recover} disabled={busy}>
              잘못 눌렀어요
            </button>
          </>
        }
      />
    </main>
  );
}
