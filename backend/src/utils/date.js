// 날짜 계산은 한국 시간(Asia/Seoul) 기준 '날짜'로 한다.
const DAY = 24 * 60 * 60 * 1000;
const KST = 9 * 60 * 60 * 1000;

// 'YYYY-MM-DD' (한국 날짜)
export function todayKst(now = new Date()) {
  return new Date(now.getTime() + KST).toISOString().slice(0, 10);
}

export function addDays(ymd, days) {
  const d = new Date(`${ymd}T00:00:00Z`);
  return new Date(d.getTime() + days * DAY).toISOString().slice(0, 10);
}

// 오늘부터 ymd 까지 남은 날 (오늘이면 0, 지났으면 음수)
export function daysUntil(ymd, now = new Date()) {
  if (!ymd) return null;
  const from = new Date(`${todayKst(now)}T00:00:00Z`);
  const to = new Date(`${String(ymd).slice(0, 10)}T00:00:00Z`);
  return Math.round((to - from) / DAY);
}

export function monthDayLabel(ymd) {
  const [, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
  return `${m}월 ${d}일`;
}

export function yearMonthLabel(ts) {
  const d = new Date(new Date(ts).getTime() + KST);
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월`;
}

// 알림 시각 → '10분 전' · '3시간 전' · '어제' · 'n일 전'
export function relativeLabel(ts, now = new Date()) {
  const diff = now.getTime() - new Date(ts).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const days = -daysUntil(todayKst(new Date(ts)), now);
  if (days === 0) return `${Math.floor(min / 60)}시간 전`;
  if (days === 1) return '어제';
  return `${days}일 전`;
}

// 알림 묶음 → '오늘' · '이번 주' · '이전'
export function groupLabel(ts, now = new Date()) {
  const days = -daysUntil(todayKst(new Date(ts)), now);
  if (days === 0) return '오늘';
  if (days < 7) return '이번 주';
  return '이전';
}
