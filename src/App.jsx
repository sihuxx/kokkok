import { useState } from 'react';
import StartScreen from './screens/StartScreen.jsx';
import ConfirmScreen from './screens/ConfirmScreen.jsx';
import GuideScreen from './screens/GuideScreen.jsx';
import DoneScreen from './screens/DoneScreen.jsx';
import { isMockMode } from './lib/api.js';
import { stopSpeaking } from './lib/speech.js';

// 화면 흐름: 시작(말하기) → 확인 → 카메라 안내 → 완료
export default function App() {
  const [screen, setScreen] = useState('start');
  const [goal, setGoal] = useState('');

  const goHome = () => {
    stopSpeaking();
    setGoal('');
    setScreen('start');
  };

  return (
    <div className="app">
      {isMockMode && <div className="mock-badge">체험 모드</div>}
      {screen === 'start' && (
        <StartScreen
          onSubmit={(text) => {
            setGoal(text);
            setScreen('confirm');
          }}
        />
      )}
      {screen === 'confirm' && (
        <ConfirmScreen goal={goal} onYes={() => setScreen('guide')} onRetry={() => setScreen('start')} />
      )}
      {screen === 'guide' && <GuideScreen goal={goal} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'done' && <DoneScreen onHome={goHome} />}
    </div>
  );
}
