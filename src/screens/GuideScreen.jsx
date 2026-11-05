import { useCallback, useEffect, useRef, useState } from 'react';
import { captureFrame, useCamera } from '../lib/camera.js';
import { useFrameChange } from '../lib/frameChange.js';
import { analyzeScreen } from '../lib/api.js';
import { speak } from '../lib/speech.js';
import { boxToRect } from '../lib/geometry.js';
import { ArrowIcon } from '../components/Icons.jsx';

const DIRECTION_TEXT = {
  up: '폰을 조금 위로 올려주세요',
  down: '폰을 조금 아래로 내려주세요',
  left: '폰을 조금 왼쪽으로 옮겨주세요',
  right: '폰을 조금 오른쪽으로 옮겨주세요',
  closer: '화면에 조금 더 가까이 가주세요',
  farther: '화면에서 조금 떨어져 주세요',
};

// 안내 문장 속 버튼 이름을 노란색으로 강조
function Highlighted({ text, target }) {
  if (!target || !text.includes(target)) return text;
  const [before, ...rest] = text.split(target);
  return (
    <>
      {before}
      <mark className="hl">{target}</mark>
      {rest.join(target)}
    </>
  );
}

export default function GuideScreen({ goal, onDone, onHome }) {
  const videoRef = useRef(null);
  const camera = useCamera(videoRef);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [, setTick] = useState(0); // 화면 크기 바뀔 때 표시 위치 다시 계산
  const historyRef = useRef([]);
  const resultRef = useRef(null);
  const busyRef = useRef(false);

  // advance: 사용자가 버튼을 눌러 화면이 바뀐 경우 → 지금 단계를 완료 기록에 추가
  const analyze = useCallback(
    async ({ advance = false } = {}) => {
      if (busyRef.current || !videoRef.current) return;
      const image = captureFrame(videoRef.current);
      if (!image) return;
      if (advance && resultRef.current && !resultRef.current.done) {
        historyRef.current = [
          ...historyRef.current,
          { step: resultRef.current.step, instruction: resultRef.current.instruction },
        ];
      }
      busyRef.current = true;
      setBusy(true);
      setError('');
      try {
        const next = await analyzeScreen({ image, goal, history: historyRef.current });
        resultRef.current = next;
        setResult(next);
        const line = next.direction && !next.target ? DIRECTION_TEXT[next.direction] || next.instruction : next.instruction;
        speak(line);
        if (next.done) setTimeout(onDone, 1800);
      } catch (e) {
        setError('괜찮아요, 화면을 한 번 더 비춰주세요');
        speak('괜찮아요, 화면을 한 번 더 비춰주세요');
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [goal, onDone],
  );

  // 카메라가 켜지면 첫 분석
  useEffect(() => {
    if (camera !== 'ready') return undefined;
    speak('키오스크 화면을 비춰주세요');
    const t = setTimeout(() => analyze(), 1200);
    return () => clearTimeout(t);
  }, [camera, analyze]);

  // 화면이 바뀌고 멈추면 → 다음 단계 자동 분석
  useFrameChange(videoRef, () => analyze({ advance: true }), { enabled: camera === 'ready' && !result?.done });

  useEffect(() => {
    const onResize = () => setTick((n) => n + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const rect = result?.box_2d ? boxToRect(result.box_2d, videoRef.current) : null;
  const showDirection = result && !result.target && result.direction;
  const stepIndex = result?.stepIndex ?? 1;
  const totalSteps = Math.max(result?.totalSteps ?? 4, stepIndex);

  let caption;
  if (camera === 'denied') caption = '카메라 사용을 허용해주세요';
  else if (camera === 'unsupported') caption = '이 브라우저에서는 카메라를 쓸 수 없어요';
  else if (error) caption = error;
  else if (busy && !result) caption = '화면을 보고 있어요…';
  else if (showDirection) caption = DIRECTION_TEXT[result.direction] || result.instruction;
  else if (result) caption = <Highlighted text={result.instruction} target={result.target} />;
  else caption = '키오스크 화면을 비춰주세요';

  return (
    <main className="screen guide">
      <div className="camera">
        <video ref={videoRef} className="camera-video" playsInline muted autoPlay />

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

        {busy && <div className="scan-frame" aria-hidden="true" />}

        {rect && !busy && !result?.isSensitive && (
          <div className="marker" style={rect} aria-hidden="true" />
        )}

        {showDirection && !busy && (
          <div className="direction" aria-hidden="true">
            <ArrowIcon direction={['up', 'down', 'left', 'right'].includes(result.direction) ? result.direction : 'down'} />
          </div>
        )}
      </div>

      <section className={`caption ${result?.isSensitive ? 'caption--safe' : ''}`} aria-live="polite">
        <button
          type="button"
          className="caption-text"
          onClick={() => result && speak(result.instruction)}
          aria-label="안내 다시 듣기"
        >
          {caption}
        </button>
        {result?.isSensitive && <p className="caption-sub">이 화면은 저장하지 않아요</p>}
        {result?.mockReason === 'no-key' && (
          <p className="caption-sub caption-warn">AI 키를 찾지 못해 체험 응답이 나왔어요 (.env 확인 후 서버 재시작)</p>
        )}
        <p className="caption-sub">내 말: "{goal}"</p>
        <div className="caption-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => analyze({ advance: true })} disabled={busy}>
            눌렀어요
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => analyze()} disabled={busy}>
            다시 보기
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onHome}>
            처음으로
          </button>
        </div>
      </section>
    </main>
  );
}
