import { useCallback, useState } from 'react';
import LandingScreen from './screens/LandingScreen.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import SettingsScreen from './screens/SettingsScreen.jsx';
import WayScreen from './screens/WayScreen.jsx';
import GuideScreen from './screens/GuideScreen.jsx';
import PhotoScreen from './screens/PhotoScreen.jsx';
import DoneScreen from './screens/DoneScreen.jsx';
import { isMockMode } from './lib/api.js';
import { stopSpeaking } from './lib/speech.js';
import { useSettings } from './lib/settings.jsx';

// 홈 화면에 설치한 앱(PWA)으로 열면 소개 화면을 건너뛰고 바로 홈
const isInstalledApp =
  typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches;

// 화면 흐름 (목적부터 정하면 AI가 훨씬 정확하게 짚어줌)
// 소개(4단계) → 1. 홈: 하고 싶은 일 말하기(말·자주 하는 일·글자, 모르면 건너뛰기)
//            → 2. 방법: 카메라로 비추기 / 사진으로 보여주기(예시 체험 포함)
//            → 3. 안내(메뉴·결제 방법은 되물어서 정함) → 완료
// 목적 없이 오면 카메라·사진 화면에서 AI가 할 일을 추천
export default function App() {
  const { settings } = useSettings();
  const [screen, setScreen] = useState(isInstalledApp ? 'home' : 'landing');
  const [goal, setGoal] = useState('');

  const goHome = () => {
    stopSpeaking();
    setGoal('');
    setScreen('home');
  };

  const afterGoal = useCallback((text) => {
    setGoal(text);
    setScreen('way');
  }, []);

  return (
    <div className="app" style={{ '--fs': settings.fontScale }}>
      {isMockMode && <div className="mock-badge">체험 모드</div>}
      {screen === 'landing' && <LandingScreen onStart={() => setScreen('home')} />}
      {screen === 'home' && <HomeScreen onSettings={() => setScreen('settings')} onGoal={afterGoal} />}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('home')} onAbout={() => setScreen('landing')} />}
      {screen === 'way' && (
        <WayScreen goal={goal} onSelect={(m) => setScreen(m === 'camera' ? 'guide' : 'photo')} onRetry={goHome} />
      )}
      {screen === 'guide' && <GuideScreen goal={goal} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'photo' && <PhotoScreen goal={goal} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'done' && <DoneScreen onHome={goHome} />}
    </div>
  );
}
