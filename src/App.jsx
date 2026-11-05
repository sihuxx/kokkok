import { useState } from 'react';
import LandingScreen from './screens/LandingScreen.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import StartScreen from './screens/StartScreen.jsx';
import SettingsScreen from './screens/SettingsScreen.jsx';
import ConfirmScreen from './screens/ConfirmScreen.jsx';
import GuideScreen from './screens/GuideScreen.jsx';
import PhotoScreen from './screens/PhotoScreen.jsx';
import DoneScreen from './screens/DoneScreen.jsx';
import { isMockMode } from './lib/api.js';
import { stopSpeaking } from './lib/speech.js';
import { useSettings } from './lib/settings.jsx';

// 홈 화면에 설치한 앱(PWA)으로 열면 소개 화면을 건너뛰고 바로 홈
const isInstalledApp =
  typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches;

// 화면 흐름
// 소개(랜딩) → 홈(방법 고르기) → 하고 싶은 일 → 카메라 안내 / 사진 안내 → 완료
// 말로 시작하기는 하고 싶은 일을 먼저 말한 뒤 카메라·사진 중에 고르기
export default function App() {
  const { settings } = useSettings();
  const [screen, setScreen] = useState(isInstalledApp ? 'home' : 'landing');
  const [mode, setMode] = useState('voice'); // camera | photo | voice
  const [goal, setGoal] = useState('');

  const goHome = () => {
    stopSpeaking();
    setGoal('');
    setScreen('home');
  };

  const afterGoal = (text) => {
    setGoal(text);
    if (mode === 'camera') setScreen('guide');
    else if (mode === 'photo') setScreen('photo');
    else setScreen('confirm');
  };

  return (
    <div className="app" style={{ '--fs': settings.fontScale }}>
      {isMockMode && <div className="mock-badge">체험 모드</div>}
      {screen === 'landing' && <LandingScreen onStart={() => setScreen('home')} />}
      {screen === 'home' && (
        <HomeScreen
          onSettings={() => setScreen('settings')}
          onAbout={() => setScreen('landing')}
          onSelect={(m) => {
            setMode(m);
            setScreen('start');
          }}
        />
      )}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('home')} />}
      {screen === 'start' && <StartScreen mode={mode} onSubmit={afterGoal} onBack={goHome} />}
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
