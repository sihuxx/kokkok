// 혼자 해낸 기록: 이 폰(브라우저)에만 저장, 서버로 보내지 않음
// done: 실제 키오스크·앱에서 끝까지 해낸 횟수 · practice: 예시 화면으로 연습한 횟수
const KEY = 'kokkok-record';

export function readRecord() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { done: Number(r.done) || 0, practice: Number(r.practice) || 0 };
  } catch {
    return { done: 0, practice: 0 };
  }
}

export function addRecord({ practice = false } = {}) {
  const r = readRecord();
  if (practice) r.practice += 1;
  else r.done += 1;
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    // 저장이 막힌 브라우저(시크릿 창 등)여도 화면은 그대로 동작
  }
  return r;
}
