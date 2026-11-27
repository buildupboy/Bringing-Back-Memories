// 화면 표시용 포맷 함수 (날짜 · 금액 · 용량 · D-day)
const won = new Intl.NumberFormat('ko-KR');

export const formatWon = (n) => `${won.format(n ?? 0)}원`;

const KST = 'Asia/Seoul';

// 11월 28일
export function formatMonthDay(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('ko-KR', { timeZone: KST, month: 'long', day: 'numeric' }).format(new Date(iso));
}

// 11.28
export function formatDot(iso) {
  if (!iso) return '';
  const parts = new Intl.DateTimeFormat('ko-KR', { timeZone: KST, month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(iso))
    .filter((p) => p.type === 'month' || p.type === 'day')
    .map((p) => p.value);
  return parts.join('.');
}

// 2027년 2월 18일
export function formatFullDate(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('ko-KR', { timeZone: KST, year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso));
}

// 11월 12일 오후 3:20
export function formatDateTime(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: KST,
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

// 오후 3:20
export function formatTime(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('ko-KR', { timeZone: KST, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
}

// D-4 / D-day / D+2
export function formatDday(days) {
  if (days === null || days === undefined) return '';
  if (days === 0) return 'D-day';
  return days > 0 ? `D-${days}` : `D+${-days}`;
}

export function formatBytes(bytes) {
  if (!bytes) return '0MB';
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(1)}GB`;
  return `${Math.round(bytes / 1024 ** 2)}MB`;
}

export function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
