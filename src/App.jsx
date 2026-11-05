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
// 소개(4단계) → 홈(방법 고르기)
//   카메라로 비추기 → 바로 카메라 → AI가 화면 보고 할 일 추천 → 안내 → 완료
//   사진으로 물어보기 → 바로 사진 올리기 → AI가 할 일 추천 → 안내 → 완료
//   말로 시작하기 → 하고 싶은 일 말하기 → 확인(카메라·사진 고르기) → 안내 → 완료
export default function App() {
  const { settings } = useSettings();
  const [screen, setScreen] = useState(isInstalledApp ? 'home' : 'landing');
  const [goal, setGoal] = useState('');

  const goHome = () => {
    stopSpeaking();
    setGoal('');
    setScreen('home');
  };

  const afterGoal = (text) => {
    setGoal(text);
    setScreen('confirm');
  };

  return (
    <div className="app" style={{ '--fs': settings.fontScale }}>
      {isMockMode && <div className="mock-badge">체험 모드</div>}
      {screen === 'landing' && <LandingScreen onStart={() => setScreen('home')} />}
      {screen === 'home' && (
        <HomeScreen
          onSettings={() => setScreen('settings')}
          onSelect={(m) => {
            setGoal('');
            if (m === 'camera') setScreen('guide');
            else if (m === 'photo') setScreen('photo');
            else setScreen('start');
          }}
        />
      )}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('home')} onAbout={() => setScreen('landing')} />}
      {screen === 'start' && <StartScreen onSubmit={afterGoal} onBack={goHome} />}
      {screen === 'confirm' && (
        <ConfirmScreen
          goal={goal}
          onCamera={() => setScreen('guide')}
          onPhoto={() => setScreen('photo')}
          onRetry={() => setScreen('start')}
          onHome={goHome}
        />
      )}
      {screen === 'guide' && <GuideScreen goal={goal} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'photo' && <PhotoScreen goal={goal} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'done' && <DoneScreen onHome={goHome} />}
    </div>
  );
}
