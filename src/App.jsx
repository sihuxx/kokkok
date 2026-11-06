import { useCallback, useState } from 'react';
import LandingScreen from './screens/LandingScreen.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import SettingsScreen from './screens/SettingsScreen.jsx';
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
// 소개(4단계) → 홈(한 화면에서 대화하듯): 하고 싶은 일 말하기 → 같은 화면에서 "키오스크 비추기" 또는 사진
//            → 안내(메뉴·결제 방법은 되물어서 정함) → 완료
// 목적 없이 오면 카메라·사진 화면에서 AI가 할 일을 추천
export default function App() {
  const { settings } = useSettings();
  const [screen, setScreen] = useState(isInstalledApp ? 'home' : 'landing');
  const [goal, setGoal] = useState('');
  const [demo, setDemo] = useState(''); // 심사위원 체험 중인 예시 ('cafe' | 'hosp')

  const goHome = () => {
    stopSpeaking();
    setGoal('');
    setDemo('');
    setScreen('home');
  };

  const start = useCallback((mode, text) => {
    setDemo('');
    setGoal(text);
    setScreen(mode === 'camera' ? 'guide' : 'photo');
  }, []);

  // 심사위원 체험: 홈에서 바로 예시 화면으로 (말하기·사진 고르기 없이)
  const startDemo = useCallback((id, text) => {
    setDemo(id);
    setGoal(text);
    setScreen('photo');
  }, []);

  return (
    <div className="app" style={{ '--fs': settings.fontScale }}>
      {(isMockMode || (screen === 'photo' && demo)) && <div className="mock-badge">체험 모드</div>}
      {screen === 'landing' && <LandingScreen onStart={() => setScreen('home')} />}
      {screen === 'home' && <HomeScreen onSettings={() => setScreen('settings')} onStart={start} onDemo={startDemo} />}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('home')} onAbout={() => setScreen('landing')} />}
      {screen === 'guide' && <GuideScreen goal={goal} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'photo' && <PhotoScreen key={demo || 'photo'} goal={goal} demo={demo} onDone={() => setScreen('done')} onHome={goHome} />}
      {screen === 'done' && <DoneScreen onHome={goHome} />}
    </div>
  );
}
