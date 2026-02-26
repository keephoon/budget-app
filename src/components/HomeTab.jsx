import { useState, useRef, useMemo } from 'react';
import {
  TrendingDown, TrendingUp, AlertCircle, Calendar, ChevronRight,
  Edit3, Trash2, Users, Tag, CheckSquare, Square, RotateCcw,
  Repeat, CalendarDays, ListChecks, Plus, Target, Sparkles,
  CalendarRange, Gift, Wallet
} from 'lucide-react';
import { formatMoney, formatDateShort, getPercentColor, formatPercent } from '../utils/formatters';
import { getCurrentPeriod, getDaysLeft, getBusinessWeek, getBusinessMonthPeriod, getBusinessMonthStr } from '../utils/businessMonth';

const SIDE_TABS = [
  { id: 'today', label: '오늘', icon: CalendarDays, color: '#7C5CFC' },
  { id: 'forecast', label: '예측', icon: TrendingUp, color: '#FF9500' },
  { id: 'routine', label: '루틴', icon: Repeat, color: '#FF6B8A' },
  { id: 'history', label: '내역', icon: ListChecks, color: '#4ECDC4' },
];

export default function HomeTab({
  user, transactions, budget, recurring, onEdit, onDelete, onSettle, onTabChange
}) {
  const [sideTab, setSideTab] = useState('today');
  const [timeScope, setTimeScope] = useState('today'); // today | week | month
  const [selectedDay, setSelectedDay] = useState(null);
  const totalBudget = budget?.totalBudget || 500000;

  const budgetSpent = transactions
    .filter(t => t.amount > 0 && !t.excludeFromBudget && t.accountId !== 'book')
    .reduce((sum, t) => {
      if (t.groupPayment) return sum + (t.groupPayment.myShare || t.amount);
      return sum + t.amount;
    }, 0);

  const remaining = totalBudget - budgetSpent;
  const daysLeft = getDaysLeft();
  const dailyAvailable = Math.round(remaining / Math.max(daysLeft, 1));
  const percent = formatPercent(budgetSpent, totalBudget);

  const now = new Date();
  const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
  const dateHeader = `${now.getFullYear()}.${now.getMonth() + 1}월`;
  const dateDay = `${now.getDate()}.${dayNames[now.getDay()]}`;

  // 오늘 거래
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);
  const todayTx = transactions.filter(t => t.date >= today && t.date <= todayEnd);
  const todaySpent = todayTx.filter(t => t.amount > 0).reduce((sum, t) => sum + t.amount, 0);
  const todayPercent = dailyAvailable > 0 ? formatPercent(todaySpent, dailyAvailable) : 0;

  // 주간 지출
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - ((now.getDay() + 6) % 7)); // 월요일
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);
  const weekTx = transactions.filter(t => t.date >= weekStart && t.date <= weekEnd);
  const weekSpent = weekTx.filter(t => t.amount > 0 && !t.excludeFromBudget).reduce((sum, t) => sum + t.amount, 0);
  const weeklyBudget = dailyAvailable * 7;

  // 월간 히트맵
  const monthDots = useMemo(() => {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const currentDay = now.getDate();
    const firstDayOfWeek = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
    const dots = [];
    const offset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    for (let i = 0; i < offset; i++) {
      dots.push({ day: null, empty: true });
    }
    for (let i = 1; i <= daysInMonth; i++) {
      const dayTx = transactions.filter(t => {
        const td = new Date(t.date);
        return td.getDate() === i && td.getMonth() === now.getMonth() && t.amount > 0;
      });
      const spent = dayTx.reduce((s, t) => s + t.amount, 0);
      dots.push({
        day: i, passed: i <= currentDay, isToday: i === currentDay, spent,
        level: spent === 0 ? 0 : spent < 10000 ? 1 : spent < 30000 ? 2 : spent < 50000 ? 3 : 4,
        transactions: dayTx,
      });
    }
    return dots;
  }, [transactions]);

  const selectedDayTx = useMemo(() => {
    if (selectedDay === null) return [];
    return transactions.filter(t => {
      const td = new Date(t.date);
      return td.getDate() === selectedDay && td.getMonth() === now.getMonth();
    });
  }, [selectedDay, transactions]);

  // 미정산
  const unsettled = transactions.filter(t => t.groupPayment && !t.groupPayment.settled && t.amount > 0);
  const unsettledTotal = unsettled.reduce((sum, t) => sum + (t.groupPayment.total - t.groupPayment.myShare), 0);

  // 다가오는 고정지출
  const upcomingRecurring = recurring.filter(r => {
    if (!r.dayOfMonth) return false;
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), r.dayOfMonth);
    if (thisMonth < now) thisMonth.setMonth(thisMonth.getMonth() + 1);
    const diff = (thisMonth - now) / (1000 * 60 * 60 * 24);
    return diff <= 3 && diff >= 0;
  });

  // 목표 달성 한줄 메시지
  const goalMessage = useMemo(() => {
    if (remaining <= 0) return { text: `예산 초과! 남은 ${daysLeft}일 동안 지출을 최소화하세요.`, type: 'danger' };
    if (dailyAvailable < 5000) return { text: `하루 ${formatMoney(dailyAvailable)}원만 쓸 수 있어요. 불필요한 소비를 줄여보세요.`, type: 'warning' };
    if (percent <= 50) return { text: `잘하고 있어요! 하루 ${formatMoney(dailyAvailable)}원씩 쓰면 ${formatMoney(remaining)}원 절약 가능!`, type: 'success' };
    if (percent <= 80) return { text: `하루 ${formatMoney(dailyAvailable)}원 이하로 쓰면 목표 달성 가능!`, type: 'info' };
    return { text: `하루 ${formatMoney(dailyAvailable)}원 이내로 절약하면 예산 안에 들어올 수 있어요.`, type: 'warning' };
  }, [remaining, dailyAvailable, daysLeft, percent]);

  // 소비 예측 데이터
  const forecast = useMemo(() => {
    const totalRecurring = recurring.reduce((s, r) => s + (r.amount || 0), 0);
    const remainingRec = recurring.filter(r => r.dayOfMonth && r.dayOfMonth > now.getDate());
    const remainingRecTotal = remainingRec.reduce((s, r) => s + (r.amount || 0), 0);
    const eventsKey = `forecast_events_${now.getFullYear()}_${now.getMonth()}`;
    let evts = [];
    try { const saved = localStorage.getItem(eventsKey); if (saved) evts = JSON.parse(saved); } catch {}
    const eventTotal = evts.reduce((s, e) => s + (e.amount || 0), 0);
    const predictedTotal = budgetSpent + remainingRecTotal + eventTotal;
    const predictedRemaining = totalBudget - predictedTotal;
    const freeSpending = Math.max(0, totalBudget - budgetSpent - remainingRecTotal - eventTotal);
    const freeDailySpending = Math.round(freeSpending / Math.max(daysLeft, 1));
    return { totalRecurring, remainingRecurring: remainingRec, remainingRecurringTotal: remainingRecTotal, events: evts, eventTotal, alreadySpent: budgetSpent, predictedTotal, predictedRemaining, freeSpending, freeDailySpending };
  }, [recurring, budgetSpent, totalBudget, daysLeft]);

  // 이벤트 관리
  const [events, setEvents] = useState(() => {
    const k = `forecast_events_${now.getFullYear()}_${now.getMonth()}`;
    try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : []; } catch { return []; }
  });
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [newEvent, setNewEvent] = useState({ name: '', amount: '', date: '' });

  const saveEvents = (evts) => {
    const k = `forecast_events_${now.getFullYear()}_${now.getMonth()}`;
    setEvents(evts);
    localStorage.setItem(k, JSON.stringify(evts));
  };
  const addEvent = () => {
    if (!newEvent.name || !newEvent.amount) return;
    saveEvents([...events, { id: Date.now(), name: newEvent.name, amount: Number(newEvent.amount), date: newEvent.date }]);
    setNewEvent({ name: '', amount: '', date: '' });
    setShowAddEvent(false);
  };
  const removeEvent = (id) => saveEvents(events.filter(e => e.id !== id));

  // 루틴 상태
  const [routineChecks, setRoutineChecks] = useState(() => {
    const key = `routine_${now.toISOString().split('T')[0]}`;
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : {};
  });
  const toggleRoutine = (id) => {
    const key = `routine_${now.toISOString().split('T')[0]}`;
    const updated = { ...routineChecks, [id]: !routineChecks[id] };
    setRoutineChecks(updated);
    localStorage.setItem(key, JSON.stringify(updated));
  };
  const getWeeklyCompletion = (recurringItem) => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      const key = `routine_${d.toISOString().split('T')[0]}`;
      const data = localStorage.getItem(key);
      const parsed = data ? JSON.parse(data) : {};
      days.push({ date: d, done: !!parsed[recurringItem.desc] });
    }
    return days;
  };

  // Ring chart
  const ringSize = 56, strokeWidth = 5;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(percent, 100) / 100) * circumference;
  const percentColor = getPercentColor(percent);

  // 주간 요일별 데이터
  const weekDailyData = useMemo(() => {
    const data = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart); d.setDate(weekStart.getDate() + i);
      const dS = new Date(d); dS.setHours(0,0,0,0);
      const dE = new Date(d); dE.setHours(23,59,59,999);
      const spent = transactions.filter(t => t.date >= dS && t.date <= dE && t.amount > 0).reduce((s, t) => s + t.amount, 0);
      data.push({ day: dayNames[d.getDay()], date: d, spent, isToday: d.toDateString() === now.toDateString() });
    }
    return data;
  }, [transactions, weekStart]);

  return (
    <div className="tab-content home-tab note-style">
      {/* 목표 달성 한줄 메시지 */}
      <div className={`goal-banner goal-${goalMessage.type}`}>
        <Target size={14} />
        <span>{goalMessage.text}</span>
      </div>

      {/* 노트 헤더 */}
      <div className="note-header">
        <div className="note-date-section">
          <span className="note-date-month">{dateHeader}</span>
          <div className="note-date-day-row">
            <span className="note-date-day">{dateDay}</span>
            <span className="note-today-badge">TODAY</span>
          </div>
        </div>
        <div className="note-budget-mini">
          <svg width={ringSize} height={ringSize} className="ring-chart-mini">
            <circle cx={ringSize/2} cy={ringSize/2} r={radius} fill="none" stroke="rgba(124,92,252,0.15)" strokeWidth={strokeWidth} />
            <circle cx={ringSize/2} cy={ringSize/2} r={radius} fill="none" stroke={percentColor} strokeWidth={strokeWidth}
              strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
              transform={`rotate(-90 ${ringSize/2} ${ringSize/2})`} />
          </svg>
          <div className="mini-budget-text">
            <span className="mini-remaining">{formatMoney(remaining)}</span>
            <span className="mini-label">남은 예산</span>
          </div>
        </div>
      </div>

      <div className="note-body">
        <div className="side-tabs">
          {SIDE_TABS.map(tab => (
            <button key={tab.id} className={`side-tab ${sideTab === tab.id ? 'active' : ''}`}
              style={{ '--tab-color': tab.color }} onClick={() => setSideTab(tab.id)}>
              <span className="side-tab-label">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="note-content">
          {/* 알림 */}
          {(unsettled.length > 0 || upcomingRecurring.length > 0) && sideTab === 'today' && (
            <div className="note-alerts">
              {unsettled.length > 0 && (
                <div className="note-alert alert-warning"><AlertCircle size={14} /><span>미정산 {unsettled.length}건 ({formatMoney(unsettledTotal)}원)</span></div>
              )}
              {upcomingRecurring.map((r, i) => (
                <div key={i} className="note-alert alert-info"><Calendar size={14} /><span>{r.dayOfMonth}일 {r.desc} {formatMoney(r.amount)}원</span></div>
              ))}
            </div>
          )}

          {/* ===== 오늘 탭 ===== */}
          {sideTab === 'today' && (
            <div className="note-section">
              <div className="time-scope-toggle">
                {[{ id: 'today', label: '오늘' }, { id: 'week', label: '주간' }, { id: 'month', label: '월간' }].map(s => (
                  <button key={s.id} className={`scope-btn ${timeScope === s.id ? 'active' : ''}`}
                    onClick={() => { setTimeScope(s.id); setSelectedDay(null); }}>{s.label}</button>
                ))}
              </div>

              {/* 오늘 */}
              {timeScope === 'today' && (
                <>
                  <div className="today-summary-bar">
                    <div className="today-bar-info"><span className="today-bar-label">오늘 지출</span><span className="today-bar-amount">{formatMoney(todaySpent)}원</span></div>
                    <div className="today-bar-track"><div className="today-bar-fill" style={{ width: `${Math.min(todayPercent, 100)}%`, background: todayPercent > 100 ? '#FF6B6B' : '#7C5CFC' }} /></div>
                    <div className="today-bar-footer"><span>하루 권장 {formatMoney(dailyAvailable)}원</span><span className={todayPercent > 100 ? 'over' : ''}>{todayPercent}%</span></div>
                  </div>
                  <div className="note-checklist">
                    {todayTx.length > 0 ? todayTx.map(t => (
                      <NoteTransactionItem key={t.id} transaction={t} onEdit={() => onEdit(t)} onDelete={() => onDelete(t.id)} onSettle={t.groupPayment && !t.groupPayment.settled ? () => onSettle(t) : null} />
                    )) : (
                      <div className="note-empty"><span className="note-empty-icon">📝</span><span>아직 오늘의 기록이 없어요</span><span className="note-empty-hint">아래 + 버튼으로 기록을 시작하세요</span></div>
                    )}
                  </div>
                  <div className="budget-detail-card">
                    <div className="budget-detail-row"><span>총 예산</span><span>{formatMoney(totalBudget)}원</span></div>
                    <div className="budget-detail-row"><span>사용</span><span className="spent">-{formatMoney(budgetSpent)}원</span></div>
                    <div className="budget-detail-row total"><span>남은 예산</span><span>{formatMoney(remaining)}원</span></div>
                    <div className="budget-detail-row sub"><span>{daysLeft}일 남음</span><span>일 {formatMoney(dailyAvailable)}원</span></div>
                  </div>
                </>
              )}

              {/* 주간 */}
              {timeScope === 'week' && (
                <>
                  <div className="today-summary-bar">
                    <div className="today-bar-info"><span className="today-bar-label">이번 주 지출</span><span className="today-bar-amount">{formatMoney(weekSpent)}원</span></div>
                    <div className="today-bar-track"><div className="today-bar-fill" style={{ width: `${Math.min(formatPercent(weekSpent, weeklyBudget), 100)}%`, background: weekSpent > weeklyBudget ? '#FF6B6B' : '#4ECDC4' }} /></div>
                    <div className="today-bar-footer"><span>주간 권장 {formatMoney(weeklyBudget)}원</span><span>{formatPercent(weekSpent, weeklyBudget)}%</span></div>
                  </div>
                  <div className="week-bars-container">
                    {weekDailyData.map((d, i) => {
                      const maxSpent = Math.max(...weekDailyData.map(x => x.spent), dailyAvailable);
                      const height = maxSpent > 0 ? (d.spent / maxSpent) * 100 : 0;
                      return (
                        <div key={i} className={`week-bar-col ${d.isToday ? 'today' : ''}`}>
                          <span className="week-bar-amount">{d.spent > 0 ? `${Math.round(d.spent/1000)}K` : ''}</span>
                          <div className="week-bar" style={{ height: `${Math.max(height, 4)}%`, background: d.spent > dailyAvailable ? '#FF6B6B' : '#7C5CFC' }} />
                          <span className="week-bar-label">{d.day}</span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="note-checklist" style={{marginTop: 12}}>
                    {weekTx.filter(t => t.amount > 0).sort((a,b) => b.amount - a.amount).slice(0, 8).map(t => (
                      <NoteTransactionItem key={t.id} transaction={t} onEdit={() => onEdit(t)} onDelete={() => onDelete(t.id)} showDate onSettle={t.groupPayment && !t.groupPayment.settled ? () => onSettle(t) : null} />
                    ))}
                  </div>
                </>
              )}

              {/* 월간 히트맵 */}
              {timeScope === 'month' && (
                <>
                  <div className="today-summary-bar">
                    <div className="today-bar-info"><span className="today-bar-label">이번 달 지출</span><span className="today-bar-amount">{formatMoney(budgetSpent)}원</span></div>
                    <div className="today-bar-track"><div className="today-bar-fill" style={{ width: `${Math.min(percent, 100)}%`, background: percent > 100 ? '#FF6B6B' : '#6366F1' }} /></div>
                    <div className="today-bar-footer"><span>월 예산 {formatMoney(totalBudget)}원</span><span className={percent > 100 ? 'over' : ''}>{percent}%</span></div>
                  </div>
                  <div className="month-heatmap">
                    <div className="heatmap-header">
                      {['월','화','수','목','금','토','일'].map(d => (<span key={d} className="heatmap-day-label">{d}</span>))}
                    </div>
                    <div className="heatmap-grid">
                      {monthDots.map((dot, idx) => (
                        <div key={idx}
                          className={`heatmap-dot ${dot.empty ? 'empty' : ''} ${dot.passed ? 'passed' : 'future'} ${dot.isToday ? 'today' : ''} ${selectedDay === dot.day ? 'selected' : ''} level-${dot.level || 0}`}
                          onClick={() => { if (dot.day) setSelectedDay(selectedDay === dot.day ? null : dot.day); }}>
                          {dot.day || ''}
                        </div>
                      ))}
                    </div>
                    <div className="dots-legend">
                      <span>적음</span>
                      <div className="dot-sample level-0" /><div className="dot-sample level-1" /><div className="dot-sample level-2" /><div className="dot-sample level-3" /><div className="dot-sample level-4" />
                      <span>많음</span>
                    </div>
                  </div>
                  {selectedDay !== null && (
                    <div className="selected-day-tx">
                      <h4>{now.getMonth()+1}월 {selectedDay}일 거래</h4>
                      {selectedDayTx.length > 0 ? selectedDayTx.map(t => (
                        <NoteTransactionItem key={t.id} transaction={t} onEdit={() => onEdit(t)} onDelete={() => onDelete(t.id)} onSettle={t.groupPayment && !t.groupPayment.settled ? () => onSettle(t) : null} />
                      )) : (
                        <div className="note-empty" style={{padding: '16px'}}><span>거래 내역이 없어요</span></div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ===== 예측 탭 ===== */}
          {sideTab === 'forecast' && (
            <div className="note-section">
              <div className="forecast-summary">
                <div className="forecast-hero">
                  <span className="forecast-hero-label">조정 가능한 일 예산</span>
                  <span className={`forecast-hero-amount ${forecast.freeDailySpending < 10000 ? 'danger' : ''}`}>{formatMoney(forecast.freeDailySpending)}원</span>
                  <span className="forecast-hero-sub">고정비·이벤트 제외 후 남은 {daysLeft}일간 하루 가용액</span>
                </div>
              </div>

              <div className="forecast-pipeline">
                <div className="pipeline-row"><span className="pipeline-label"><Wallet size={13} /> 월 예산</span><span className="pipeline-value">{formatMoney(totalBudget)}원</span></div>
                <div className="pipeline-row used"><span className="pipeline-label">이미 사용</span><span className="pipeline-value">-{formatMoney(forecast.alreadySpent)}원</span></div>
                <div className="pipeline-row fixed"><span className="pipeline-label"><Repeat size={13} /> 남은 고정비</span><span className="pipeline-value">-{formatMoney(forecast.remainingRecurringTotal)}원</span></div>
                {forecast.remainingRecurring.map(r => (
                  <div key={r.id || r.desc} className="pipeline-row sub-row"><span className="pipeline-label">&nbsp;&nbsp;{r.dayOfMonth}일 {r.desc}</span><span className="pipeline-value">-{formatMoney(r.amount)}원</span></div>
                ))}
                {events.length > 0 && (
                  <div className="pipeline-row event"><span className="pipeline-label"><Gift size={13} /> 예정 이벤트</span><span className="pipeline-value">-{formatMoney(events.reduce((s,e) => s + (e.amount||0), 0))}원</span></div>
                )}
                {events.map(e => (
                  <div key={e.id} className="pipeline-row sub-row">
                    <span className="pipeline-label">&nbsp;&nbsp;{e.name}{e.date ? ` (${e.date})` : ''}</span>
                    <span className="pipeline-value">-{formatMoney(e.amount)}원<button className="event-remove-btn" onClick={() => removeEvent(e.id)}>&times;</button></span>
                  </div>
                ))}
                <div className="pipeline-row result">
                  <span className="pipeline-label">자유 소비 가능</span>
                  <span className={`pipeline-value ${forecast.freeSpending <= 0 ? 'danger-text' : 'accent-text'}`}>{formatMoney(forecast.freeSpending)}원</span>
                </div>
              </div>

              {showAddEvent ? (
                <div className="event-add-form">
                  <input type="text" placeholder="이벤트 (예: 결혼식)" value={newEvent.name} onChange={e => setNewEvent({...newEvent, name: e.target.value})} className="input-field" />
                  <div className="event-add-row">
                    <input type="number" placeholder="예상 금액" value={newEvent.amount} onChange={e => setNewEvent({...newEvent, amount: e.target.value})} inputMode="numeric" className="input-field" />
                    <input type="text" placeholder="날짜 (선택)" value={newEvent.date} onChange={e => setNewEvent({...newEvent, date: e.target.value})} className="input-field" />
                  </div>
                  <div className="event-add-actions">
                    <button className="btn-primary" onClick={addEvent}>추가</button>
                    <button className="btn-secondary" onClick={() => setShowAddEvent(false)}>취소</button>
                  </div>
                </div>
              ) : (
                <button className="add-btn" onClick={() => setShowAddEvent(true)}><Plus size={14} /> 이벤트 추가 (결혼식, 여행 등)</button>
              )}

              <div className="forecast-insight">
                {forecast.predictedRemaining > 0 ? (
                  <p>💡 현재 계획대로라면 <strong>{formatMoney(forecast.predictedRemaining)}원</strong>이 남을 것으로 예상돼요.</p>
                ) : (
                  <p>⚠️ 현재 계획대로라면 <strong>{formatMoney(Math.abs(forecast.predictedRemaining))}원</strong>이 부족할 수 있어요. 소비 조정이 필요합니다.</p>
                )}
              </div>
            </div>
          )}

          {/* ===== 루틴 탭 ===== */}
          {sideTab === 'routine' && (
            <div className="note-section">
              <div className="routine-header"><h3>고정지출 루틴</h3><span className="routine-count">{recurring.filter(r => routineChecks[r.desc]).length}/{recurring.length}</span></div>
              {recurring.length > 0 ? recurring.map((r, i) => {
                const weekDays = getWeeklyCompletion(r);
                const completedCount = weekDays.filter(d => d.done).length;
                return (
                  <div key={i} className="routine-item">
                    <div className="routine-item-top" onClick={() => toggleRoutine(r.desc)}>
                      {routineChecks[r.desc] ? <CheckSquare size={20} className="routine-check checked" /> : <Square size={20} className="routine-check" />}
                      <div className="routine-info">
                        <span className={`routine-name ${routineChecks[r.desc] ? 'done' : ''}`}>{r.desc}</span>
                        <span className="routine-meta">매월 {r.dayOfMonth}일 · {r.category} · {formatMoney(r.amount)}원</span>
                      </div>
                      <span className="routine-progress">{completedCount}/7</span>
                    </div>
                    <div className="routine-week-dots">
                      {weekDays.map((d, j) => (
                        <div key={j} className={`week-dot ${d.done ? 'done' : ''} ${j === 6 ? 'today' : ''}`}><span>{dayNames[d.date.getDay()]}</span></div>
                      ))}
                    </div>
                  </div>
                );
              }) : (
                <div className="note-empty"><span className="note-empty-icon">🔄</span><span>등록된 고정지출이 없어요</span><span className="note-empty-hint">설정에서 고정지출을 추가하세요</span></div>
              )}
            </div>
          )}

          {/* ===== 내역 탭 ===== */}
          {sideTab === 'history' && (
            <div className="note-section">
              <div className="transactions-list note-list">
                {transactions.slice(0, 15).map(t => (
                  <NoteTransactionItem key={t.id} transaction={t} onEdit={() => onEdit(t)} onDelete={() => onDelete(t.id)} showDate onSettle={t.groupPayment && !t.groupPayment.settled ? () => onSettle(t) : null} />
                ))}
                {transactions.length === 0 && (<div className="note-empty"><span className="note-empty-icon">📋</span><span>이번 달 거래 내역이 없어요</span></div>)}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* 노트 스타일 거래 아이템 */
function NoteTransactionItem({ transaction: t, onEdit, onDelete, onSettle, showDate }) {
  const [swipeX, setSwipeX] = useState(0);
  const startX = useRef(0);
  const isDragging = useRef(false);
  const handleTouchStart = (e) => { startX.current = e.touches[0].clientX; isDragging.current = true; };
  const handleTouchMove = (e) => { if (!isDragging.current) return; const diff = e.touches[0].clientX - startX.current; if (diff < 0) setSwipeX(Math.max(diff, -100)); else setSwipeX(0); };
  const handleTouchEnd = () => { isDragging.current = false; setSwipeX(swipeX < -50 ? -100 : 0); };
  const isIncome = t.amount < 0;
  const isGroupPayment = t.groupPayment && !t.groupPayment.settled;
  const displayAmount = t.groupPayment ? t.groupPayment.myShare : Math.abs(t.amount);
  return (
    <div className="note-tx-wrapper">
      <div className="note-tx-actions">
        <button className="note-tx-btn edit" onClick={onEdit}><Edit3 size={14} /></button>
        <button className="note-tx-btn delete" onClick={onDelete}><Trash2 size={14} /></button>
      </div>
      <div className="note-tx-item" style={{ transform: `translateX(${swipeX}px)` }}
        onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}
        onClick={() => { if (swipeX === 0) onEdit(); else setSwipeX(0); }}>
        <div className="note-tx-line" />
        <div className="note-tx-content">
          <div className="note-tx-left">
            <span className="note-tx-desc">{t.desc}</span>
            <div className="note-tx-meta">
              {showDate && <span>{formatDateShort(t.date)}</span>}
              <span>{t.accountName || '체크카드'}</span>
              <span>{t.category}</span>
            </div>
            {(isGroupPayment || t.excludeFromBudget || t.tags?.length > 0) && (
              <div className="note-tx-badges">
                {isGroupPayment && <span className="tx-badge badge-group" onClick={e => { e.stopPropagation(); onSettle?.(); }}><Users size={10} /> 대납</span>}
                {t.groupPayment?.settled && <span className="tx-badge badge-settled">정산완료</span>}
                {t.excludeFromBudget && <span className="tx-badge badge-excluded">예산제외</span>}
                {t.tags?.map(tag => <span key={tag} className="tx-badge badge-tag"><Tag size={10} /> {tag}</span>)}
              </div>
            )}
          </div>
          <span className={`note-tx-amount ${isIncome ? 'income' : ''}`}>{isIncome ? '+' : '-'}{formatMoney(displayAmount)}</span>
        </div>
      </div>
    </div>
  );
}
