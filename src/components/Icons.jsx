export function MicIcon({ size = 48 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </svg>
  );
}

export function CheckIcon({ size = 48 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5L19 7" />
    </svg>
  );
}

const ARROW_ROTATE = { down: 0, left: 90, up: 180, right: 270 };

export function ArrowIcon({ direction = 'down', size = 64 }) {
  const rotate = ARROW_ROTATE[direction] ?? 0;
  return (
    <svg width={size} height={size} viewBox="0 0 40 44" aria-hidden="true" style={{ transform: `rotate(${rotate}deg)` }}>
      <path d="M20 4 V36 M8 24 L20 38 L32 24" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
