import { useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, Landmark, PiggyBank, CreditCard, BarChart3, Target, CheckCircle2, Circle, Plus, X, ChevronDown, ChevronUp, Camera, Save } from 'lucide-react';
import { formatMoney, formatDelta, getPercentColor } from '../utils/formatters';

export default function AssetsTab({ accounts, transactions, userId, onUpdateAccount }) {
  const [showGoals, setShowGoals] = useState(true);
  const [showAccounts, setShowAccounts] = useState(true);
  const [showSnapshot, setShowSnapshot] = useState(false);
  const [snapshotData, setSnapshotData] = useState({});
  const [goals, setGoals] = useState(() => {
    const saved = localStorage.getItem(`goals_${userId}`);
    return saved ? JSON.parse(saved) : [
      { id: '1', title: '비상금 300만원 모으기', target: 3000000, current: 1200000, emoji: '🛡️' },
      { id: '2', title: '여행 자금 100만원', target: 1000000, current: 350000, emoji: '✈️' },
    ];
  });
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [newGoal, setNewGoal] = useState({ title: '', target: '', emoji: '🎯' });

  // 연간 프로그레스
  const yearProgress = useMemo(() => {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const endOfYear = new Date(now.getFullYear(), 11, 31);
    const totalDays = Math.ceil((endOfYear - startOfYear) / (1000 * 60 * 60 * 24)) + 1;
    const daysPassed = Math.ceil((now - startOfYear) / (1000 * 60 * 60 * 24));
    const daysLeft = totalDays - daysPassed;
    const percent = Math.round((daysPassed / totalDays) * 100);
    return { year: now.getFullYear(), daysPassed, daysLeft, totalDays, percent };
  }, []);

  // 계좌 유형별 그룹핑 & 합계
  const accountGroups = useMemo(() => {
    const groups = {
      checking: { label: '입출금', icon: Landmark, items: [], total: 0 },
      savings: { label: '저축', icon: PiggyBank, items: [], total: 0 },
      credit_card: { label: '신용', icon: CreditCard, items: [], total: 0 },
      investment: { label: '투자', icon: BarChart3, items: [], total: 0 },
    };
    accounts.forEach(acc => {
      const group = groups[acc.type] || groups.checking;
      group.items.push(acc);
      group.total += acc.balance || 0;
    });
    return groups;
  }, [accounts]);

  const totalAssets = Object.values(accountGroups).reduce((s, g) => s + g.total, 0);

  // 이번 달 수입/지출/저축
  const monthSummary = useMemo(() => {
    const income = transactions.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
    const expense = transactions.filter(t => t.amount > 0 && t.type !== 'transfer').reduce((s, t) => s + t.amount, 0);
    const savings = transactions.filter(t => t.transferType === 'savings').reduce((s, t) => s + t.amount, 0);
    return { income, expense, savings };
  }, [transactions]);

  const saveGoals = (newGoals) => {
    setGoals(newGoals);
    localStorage.setItem(`goals_${userId}`, JSON.stringify(newGoals));
  };

  const addGoal = () => {
    if (!newGoal.title || !newGoal.target) return;
    const goal = {
      id: Date.now().toString(),
      title: newGoal.title,
      target: Number(newGoal.target),
      current: 0,
      emoji: newGoal.emoji,
    };
    saveGoals([...goals, goal]);
    setNewGoal({ title: '', target: '', emoji: '🎯' });
    setShowAddGoal(false);
  };

  const updateGoalProgress = (goalId, amount) => {
    const updated = goals.map(g =>
      g.id === goalId ? { ...g, current: Math.min(g.current + Number(amount), g.target) } : g
    );
    saveGoals(updated);
  };

  const removeGoal = (goalId) => {
    saveGoals(goals.filter(g => g.id !== goalId));
  };

  return (
    <div className="tab-content assets-tab">

      {/* 연간 프로그레스 */}
      <div className="card year-progress-card">
        <div className="year-header">
          <span className="year-number">{yearProgress.year}</span>
          <span className="year-info">{yearProgress.daysLeft}일 남음</span>
        </div>
        <div className="year-bar">
          <div className="year-bar-fill" style={{ width: `${yearProgress.percent}%` }} />
        </div>
        <span className="year-percent">{yearProgress.percent}%</span>
      </div>

      {/* 자산 스냅샷 입력 (토스 스타일) */}
      <div className="card snapshot-card">
        <div className="collapsible" onClick={() => setShowSnapshot(!showSnapshot)}>
          <div className="collapsible-left">
            <Camera size={18} />
            <h3>자산 스냅샷</h3>
          </div>
          {showSnapshot ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>
        {showSnapshot && (
          <div className="snapshot-body">
            <div className="snapshot-total-hero">
              <span className="snapshot-total-label">총 자산</span>
              <span className="snapshot-total-amount">{formatMoney(totalAssets)}원</span>
            </div>
            <p className="snapshot-hint">토스 앱의 자산 화면을 보면서 현재 잔액을 입력하세요</p>
            {/* 유형별 그룹핑 */}
            {Object.entries(accountGroups).map(([type, group]) => {
              if (group.items.length === 0) return null;
              const GroupIcon = group.icon;
              return (
                <div key={type} className="snapshot-group">
                  <div className="snapshot-group-header">
                    <GroupIcon size={14} />
                    <span>{group.label}</span>
                    <span className="snapshot-group-total">{formatMoney(group.total)}원</span>
                  </div>
                  {group.items.map(acc => (
                    <div key={acc.id} className="snapshot-row">
                      <span className="snapshot-name">{acc.name}</span>
                      <span className="snapshot-current">{formatMoney(acc.balance || 0)}원</span>
                      <div className="snapshot-input-wrap">
                        <input
                          type="number"
                          inputMode="numeric"
                          placeholder="새 잔액"
                          value={snapshotData[acc.id] ?? ''}
                          onChange={e => setSnapshotData({ ...snapshotData, [acc.id]: e.target.value })}
                          className="snapshot-input"
                        />
                        <span className="snapshot-unit">원</span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
            <button className="btn-primary snapshot-save" onClick={() => {
              Object.entries(snapshotData).forEach(([id, val]) => {
                if (val !== '' && onUpdateAccount) onUpdateAccount(id, { balance: Number(val) });
              });
              setSnapshotData({});
              setShowSnapshot(false);
            }}>
              <Save size={16} /> 스냅샷 저장
            </button>
            <span className="snapshot-date">마지막 업데이트: {new Date().toLocaleDateString('ko-KR')}</span>
          </div>
        )}
      </div>

      {/* 순자산 히어로 */}
      <div className="card asset-hero-card">
        <span className="asset-hero-label">순자산</span>
        <span className="asset-hero-amount">{formatMoney(totalAssets)}원</span>
        <div className="month-flow">
          <div className="flow-item income-flow">
            <TrendingDown size={14} />
            <span>수입</span>
            <span className="flow-amount">{formatMoney(monthSummary.income)}</span>
          </div>
          <div className="flow-item expense-flow">
            <TrendingUp size={14} />
            <span>지출</span>
            <span className="flow-amount">{formatMoney(monthSummary.expense)}</span>
          </div>
          <div className="flow-item savings-flow">
            <PiggyBank size={14} />
            <span>저축</span>
            <span className="flow-amount">{formatMoney(monthSummary.savings)}</span>
          </div>
        </div>
      </div>

      {/* 목표 (체크리스트 스타일) */}
      <div className="card">
        <div className="collapsible" onClick={() => setShowGoals(!showGoals)}>
          <div className="collapsible-left">
            <Target size={18} />
            <h3>자산 목표</h3>
          </div>
          {showGoals ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>
        {showGoals && (
          <div className="goals-list">
            {goals.map(goal => {
              const percent = Math.round((goal.current / goal.target) * 100);
              const isComplete = percent >= 100;
              return (
                <div key={goal.id} className={`goal-item ${isComplete ? 'complete' : ''}`}>
                  <div className="goal-header">
                    <span className="goal-emoji">{goal.emoji}</span>
                    <div className="goal-info">
                      <span className="goal-title">{goal.title}</span>
                      <span className="goal-amounts">
                        {formatMoney(goal.current)} / {formatMoney(goal.target)}원
                      </span>
                    </div>
                    {isComplete ? (
                      <CheckCircle2 size={20} className="goal-check complete" />
                    ) : (
                      <Circle size={20} className="goal-check" />
                    )}
                  </div>
                  <div className="goal-bar-track">
                    <div
                      className="goal-bar-fill"
                      style={{
                        width: `${Math.min(percent, 100)}%`,
                        background: isComplete ? '#51CF66' : getPercentColor(100 - percent),
                      }}
                    />
                  </div>
                  <div className="goal-footer">
                    <span className="goal-percent">{percent}%</span>
                    {!isComplete && (
                      <div className="goal-quick-add">
                        {[10000, 50000, 100000].map(amt => (
                          <button key={amt} className="goal-add-btn" onClick={() => updateGoalProgress(goal.id, amt)}>
                            +{amt >= 10000 ? `${amt / 10000}만` : `${amt / 1000}천`}
                          </button>
                        ))}
                      </div>
                    )}
                    <button className="goal-remove" onClick={() => removeGoal(goal.id)}>
                      <X size={14} />
                    </button>
                  </div>
                </div>
              );
            })}

            {showAddGoal ? (
              <div className="goal-add-form">
                <div className="goal-add-row">
                  <select value={newGoal.emoji} onChange={e => setNewGoal({ ...newGoal, emoji: e.target.value })}>
                    {['🎯', '🛡️', '✈️', '🏠', '🚗', '💰', '📚', '💪', '🎓'].map(e => (
                      <option key={e} value={e}>{e}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="목표 이름"
                    value={newGoal.title}
                    onChange={e => setNewGoal({ ...newGoal, title: e.target.value })}
                  />
                </div>
                <input
                  type="number"
                  placeholder="목표 금액"
                  value={newGoal.target}
                  onChange={e => setNewGoal({ ...newGoal, target: e.target.value })}
                  inputMode="numeric"
                />
                <div className="goal-add-actions">
                  <button className="btn-primary" onClick={addGoal}>추가</button>
                  <button className="btn-secondary" onClick={() => setShowAddGoal(false)}>취소</button>
                </div>
              </div>
            ) : (
              <button className="add-goal-btn" onClick={() => setShowAddGoal(true)}>
                <Plus size={16} /> 목표 추가
              </button>
            )}
          </div>
        )}
      </div>

      {/* 계좌 목록 */}
      <div className="card">
        <div className="collapsible" onClick={() => setShowAccounts(!showAccounts)}>
          <div className="collapsible-left">
            <Landmark size={18} />
            <h3>계좌</h3>
          </div>
          {showAccounts ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>
        {showAccounts && (
          <div className="account-groups">
            {Object.entries(accountGroups).map(([type, group]) => {
              if (group.items.length === 0) return null;
              const GroupIcon = group.icon;
              return (
                <div key={type} className="account-group">
                  <div className="account-group-header">
                    <GroupIcon size={14} />
                    <span>{group.label}</span>
                    <span className="account-group-total">{formatMoney(group.total)}원</span>
                  </div>
                  {group.items.map(acc => (
                    <div key={acc.id} className="account-item">
                      <span className="account-name">{acc.name}</span>
                      <span className={`account-balance ${(acc.balance || 0) < 0 ? 'negative' : ''}`}>
                        {formatMoney(acc.balance || 0)}원
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 동기부여 카드 */}
      <div className="card motivation-card">
        <MotivationMessage goals={goals} monthSummary={monthSummary} />
      </div>
    </div>
  );
}

function MotivationMessage({ goals, monthSummary }) {
  const messages = [
    { condition: monthSummary.savings > 0, text: `이번 달 ${formatMoney(monthSummary.savings)}원을 저축했어요! 꾸준함이 부를 만듭니다.`, emoji: '🌱' },
    { condition: goals.some(g => g.current / g.target >= 0.5), text: '목표의 절반을 넘었어요! 포기하지 마세요.', emoji: '🔥' },
    { condition: goals.some(g => g.current / g.target >= 1), text: '목표를 달성했어요! 새로운 목표를 세워보세요.', emoji: '🎉' },
    { condition: true, text: '매일의 작은 절약이 큰 자산을 만듭니다.', emoji: '💪' },
  ];

  const msg = messages.find(m => m.condition);
  return (
    <div className="motivation-content">
      <span className="motivation-emoji">{msg.emoji}</span>
      <span className="motivation-text">{msg.text}</span>
    </div>
  );
}
