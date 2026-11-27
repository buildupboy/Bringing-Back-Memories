// 날짜 계산. D-day 는 한국 시간(KST, UTC+9) 기준 '날짜'로 센다.
export const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export const addDays = (iso, days) => new Date(new Date(iso).getTime() + days * DAY_MS).toISOString();
export const addMinutes = (iso, minutes) => new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();

// KST 기준 그 날의 0시를 나타내는 UTC 기준 날짜 번호 (일 단위 비교용)
function kstDayNumber(date) {
  return Math.floor((new Date(date).getTime() + KST_OFFSET_MS) / DAY_MS);
}

// 오늘(KST)부터 target 까지 남은 날. 오늘이면 0, 내일이면 1, 지났으면 음수.
export function daysUntil(target, now = new Date()) {
  return kstDayNumber(target) - kstDayNumber(now);
}

// KST 오늘 날짜 { year, month, day }
export function todayKst(now = new Date()) {
  const d = new Date(new Date(now).getTime() + KST_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

// KST 날짜(연·월·일)의 0시를 ISO 문자열로
export function kstDateToIso(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day) - KST_OFFSET_MS).toISOString();
}

export function isValidDate(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}
