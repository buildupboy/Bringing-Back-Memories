// 사진첩 화면 전용 SVG 아이콘. 색은 currentColor를 따른다.
const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' };

function QrCorner() {
  return <><rect x="14" y="14" width="3" height="3" rx=".6" /><rect x="19" y="14" width="2" height="2" rx=".5" /><rect x="14" y="19" width="2" height="2" rx=".5" /><rect x="18" y="18" width="3" height="3" rx=".6" /></>;
}

export function VoiceQrIcon({ size = 24 }) {
  return <svg {...base} width={size} height={size}><rect x="8" y="2.5" width="6" height="10" rx="3" /><path d="M5.5 10.5a5.5 5.5 0 0 0 11 0M11 16v3M8 19.5h6" /><QrCorner /></svg>;
}

export function VideoQrIcon({ size = 24 }) {
  return <svg {...base} width={size} height={size}><rect x="2.5" y="4" width="14" height="11" rx="2.5" /><path d="m8 7.8 3.6 1.7L8 11.2Z" fill="currentColor" /><QrCorner /></svg>;
}

export function EmptyPhotoIcon({ size = 36 }) {
  return <svg {...base} width={size} height={size}><rect x="3" y="4.5" width="18" height="15" rx="3" /><circle cx="8.5" cy="10" r="1.6" /><path d="m4 17 5-4.5 3.5 3 3-2.5L20 17" /></svg>;
}
