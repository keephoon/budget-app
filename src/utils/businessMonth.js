/**
 * 사업 월/주차 계산 유틸리티
 * 목요일 기준 사업월 (ISO 주차 방식 변형)
 */

// 날짜 → 사업월 문자열 (YYYY-MM)
export function getBusinessMonthStr(date) {
  const d = new Date(date);
  let day = d.getDay();
  if (day === 0) day = 7;
  d.setDate(d.getDate() - day + 4);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

// 사업월의 시작/끝 기간 계산
export function getBusinessMonthPeriod(year, month) {
  const firstDayOfMonth = new Date(year, month, 1);
  let day = firstDayOfMonth.getDay();
  if (day === 0) day = 7;
  const firstThursday = new Date(year, month, 1 + (4 - day + 7) % 7);
  const startDate = new Date(firstThursday);
  startDate.setDate(firstThursday.getDate() - 3);

  const lastDayOfMonth = new Date(year, month + 1, 0);
  day = lastDayOfMonth.getDay();
  if (day === 0) day = 7;
  const lastThursday = new Date(year, month, lastDayOfMonth.getDate() - (day - 4 + 7) % 7);
  const endDate = new Date(lastThursday);
  endDate.setDate(lastThursday.getDate() + 3);
  endDate.setHours(23, 59, 59, 999);

  return { start: startDate, end: endDate };
}

// 날짜 → 주차 계산
export function getBusinessWeek(date) {
  const d = new Date(date);
  const monthStr = getBusinessMonthStr(date);
  const [year, month] = monthStr.split('-').map(Number);
  const period = getBusinessMonthPeriod(year, month - 1);
  const diffTime = d.getTime() - period.start.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  return Math.floor(diffDays / 7) + 1;
}

// 현재 사업월 기간 가져오기
export function getCurrentPeriod() {
  const now = new Date();
  const currentMonth = getBusinessMonthStr(now);
  const [year, month] = currentMonth.split('-').map(Number);
  const period = getBusinessMonthPeriod(year, month - 1);
  return { monthStr: currentMonth, ...period };
}

// 남은 일수 계산
export function getDaysLeft() {
  const { end } = getCurrentPeriod();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(1, Math.ceil((end - today) / (1000 * 60 * 60 * 24)));
}
