/**
 * 포맷팅 유틸리티
 */

// 금액 포맷 (1000 → "1,000")
export function formatMoney(amount) {
  if (amount == null || isNaN(amount)) return '0';
  return Math.abs(amount).toLocaleString('ko-KR');
}

// 금액 + 부호 포맷 (양수: -1,000, 음수: +1,000)
export function formatMoneyWithSign(amount) {
  if (amount == null) return '0';
  const abs = formatMoney(amount);
  if (amount > 0) return `-${abs}`;
  if (amount < 0) return `+${abs}`;
  return abs;
}

// 날짜 포맷 (MM-DD)
export function formatDateShort(date) {
  const d = new Date(date);
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 날짜 포맷 (YYYY-MM-DD)
export function formatDateFull(date) {
  const d = new Date(date);
  return d.toISOString().split('T')[0];
}

// 날짜 포맷 (M월 D일)
export function formatDateKorean(date) {
  const d = new Date(date);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 퍼센트 포맷
export function formatPercent(value, total) {
  if (!total || total === 0) return 0;
  return Math.round((value / total) * 100);
}

// 퍼센트 색상 (0~100: green→yellow→red)
export function getPercentColor(percent) {
  if (percent <= 50) return '#51CF66';
  if (percent <= 80) return '#FFD93D';
  if (percent <= 100) return '#FF922B';
  return '#FF6B6B';
}

// 변화량 포맷 (+320,000 / -150,000)
export function formatDelta(value) {
  if (value == null) return '0';
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toLocaleString('ko-KR')}`;
}

// 변화율 포맷 (+2.6%)
export function formatDeltaPercent(current, previous) {
  if (!previous || previous === 0) return '';
  const pct = ((current - previous) / Math.abs(previous)) * 100;
  const sign = pct >= 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}
