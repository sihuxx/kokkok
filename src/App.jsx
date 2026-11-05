import { useState } from 'react';
import StartScreen from './screens/StartScreen.jsx';
import SettingsScreen from './screens/SettingsScreen.jsx';
import ConfirmScreen from './screens/ConfirmScreen.jsx';
import GuideScreen from './screens/GuideScreen.jsx';
import PhotoScreen from './screens/PhotoScreen.jsx';
import DoneScreen from './screens/DoneScreen.jsx';
import { isMockMode } from './lib/api.js';
import { stopSpeaking } from './lib/speech.js';
import { useSettings } from './lib/settings.jsx';

// 화면 흐름: 시작(말하기) → 확인 → 카메라 안내 또는 사진 안내 → 완료
export default function App() {
  const { settings } = useSettings();
  const [screen, setScreen] = useState('start');
  const [goal, setGoal] = useState('');

  const goHome = () => {
    stopSpeaking();
    setGoal('');
    setScreen('start');
  };

  return (
    <div className="app" style={{ '--fs': settings.fontScale }}>
      {isMockMode && <div className="mock-badge">체험 모드</div>}
      {screen === 'start' && (
        <StartScreen
          onSettings={() => setScreen('settings')}
          onSubmit={(text) => {
            setGoal(text);
            setScreen('confirm');
          }}
        />
      )}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('start')} />}
      {screen === 'confirm' && (
        <ConfirmScreen
          goal={goal}
          onCamera={() => setScreen('guide')}
          onPhoto={() => setScreen('photo')}
          onRetry={() => setScreen('start')}
        />
      )}
      {screen === 'guide' && <GuideScreen goal={goal} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'photo' && <PhotoScreen goal={goal} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'done' && <DoneScreen onHome={goHome} />}
    </div>
  );
}
