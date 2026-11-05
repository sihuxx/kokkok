import { useCallback, useEffect, useRef, useState } from 'react';
import { captureFrame, useCamera } from '../lib/camera.js';
import { useFrameChange } from '../lib/frameChange.js';
import { analyzeScreen, askScreen, suggestScreen } from '../lib/api.js';
import { speak, speakUi } from '../lib/speech.js';
import { useSettings } from '../lib/settings.jsx';
import { boxToRect } from '../lib/geometry.js';
import { ArrowIcon } from '../components/Icons.jsx';
import PaymentCard from '../components/PaymentCard.jsx';
import GoalPicker from '../components/GoalPicker.jsx';
import GuidePanel, { Highlighted, lineFor } from '../components/GuidePanel.jsx';

const RETRY = '괜찮아요, 화면을 한 번 더 비춰주세요';

// 카메라로 키오스크를 비추며 한 단계씩 안내받는 화면
// 하고 싶은 일(goal)이 없으면: 카메라가 바로 켜지고, AI가 화면을 보고 할 만한 일을 추천
export default function GuideScreen({ goal: initialGoal = '', onDone, onHome }) {
  const { settings } = useSettings();
  const videoRef = useRef(null);
  const camera = useCamera(videoRef);
  const [goal, setGoal] = useState(initialGoal);
  const [suggest, setSuggest] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [answer, setAnswer] = useState(null); // 말로 물어본 질문과 답
  const [askBox, setAskBox] = useState(null); // 답과 관련된 표시 위치
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(''); // AI 연결 문제 원인
  const [, setTick] = useState(0); // 화면 크기 바뀔 때 표시 위치 다시 계산
  const goalRef = useRef(initialGoal);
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
    }
  }, []);

  // 하고 싶은 일을 아직 안 정했을 때: 화면을 보고 할 만한 일 추천
  const suggestNow = useCallback(
    () =>
      run(async (image) => {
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
        if (advance && resultRef.current && !resultRef.current.done) {
          historyRef.current = [
            ...historyRef.current,
            { step: resultRef.current.step, instruction: resultRef.current.instruction },
          ];
        }
        const next = await analyzeScreen({ image, goal: goalRef.current, history: historyRef.current, lang: settings.lang });
        resultRef.current = next;
        setResult(next);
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
        const r = await askScreen({ image, goal: goalRef.current, question, lang: settings.lang });
        setAnswer({ question, answer: r.answer });
        setAskBox(r.box_2d);
        speak(r.answer);
      }),
    [run, settings.lang],
  );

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

  // 화면이 바뀌고 멈추면 → 다음 단계 자동 분석 (하고 싶은 일을 정한 뒤에만)
  useFrameChange(videoRef, () => analyze({ advance: true }), {
    enabled: camera === 'ready' && Boolean(goal) && !result?.done,
  });

  useEffect(() => {
    const onResize = () => setTick((n) => n + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const box = askBox || result?.box_2d;
  const rect = box && !result?.isSensitive ? boxToRect(box, videoRef.current) : null;
  const showDirection = result && !result.target && result.direction && !answer;
  const stepIndex = result?.stepIndex ?? 1;
  const totalSteps = Math.max(result?.totalSteps ?? 4, stepIndex);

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

        <button type="button" className="back-btn back-btn--float" onClick={onHome}>
          ← 홈
        </button>

        {goal && result && (
          <div className="step-card">
            <b>
              {stepIndex} / {totalSteps} 단계{result?.step ? ` · ${result.step}` : ''}
            </b>
            <div className="step-bar" aria-hidden="true">
              {Array.from({ length: totalSteps }, (_, i) => (
                <span key={i} className={i + 1 < stepIndex ? 'is-done' : i + 1 === stepIndex ? 'is-now' : ''} />
              ))}
            </div>
          </div>
        )}

        {busy && <div className="scan-frame" aria-hidden="true" />}
        {rect && !busy && <div className="marker" style={rect} aria-hidden="true" />}

        {showDirection && !busy && (
          <div className="direction" aria-hidden="true">
            <ArrowIcon direction={['up', 'down', 'left', 'right'].includes(result.direction) ? result.direction : 'down'} />
          </div>
        )}

        {result?.payment && !answer && (
          <div className="pay-float">
            <PaymentCard payment={result.payment} mock={result.mock} />
          </div>
        )}
      </div>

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
        picker={!goal && !cameraProblem ? <GoalPicker suggest={suggest} busy={busy} error={error} onPick={pickGoal} /> : null}
        actions={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => analyze({ advance: true })} disabled={busy}>
              눌렀어요
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => analyze()} disabled={busy}>
              다시 보기
            </button>
          </>
        }
      />
    </main>
  );
}
