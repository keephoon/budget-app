import { useState, useMemo } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Filler, Title, Tooltip, Legend } from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import { TrendingUp, TrendingDown, Award, Target, Flame, ChevronDown, ChevronUp } from 'lucide-react';
import { formatMoney, formatPercent, getPercentColor } from '../utils/formatters';
import { getCurrentPeriod, getBusinessWeek } from '../utils/businessMonth';
import { DEFAULT_CATEGORIES, CATEGORY_MAP } from '../utils/constants';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Filler, Title, Tooltip, Legend);

export default function StatsTab({ transactions, budget, darkMode }) {
  const [showDaily, setShowDaily] = useState(true);
  const [showCategory, setShowCategory] = useState(true);
  const [showHabits, setShowHabits] = useState(true);

  const categoryBudgets = budget?.categoryBudgets || {};
  const { start, end } = getCurrentPeriod();

  // 카테고리별 지출 계산
  const categorySpending = useMemo(() => {
    const spending = {};
    transactions.filter(t => t.amount > 0 && !t.excludeFromBudget).forEach(t => {
      const amt = t.groupPayment ? t.groupPayment.myShare : t.amount;
      spending[t.category] = (spending[t.category] || 0) + amt;
    });
    return spending;
  }, [transactions]);

  // 카테고리별 예산 소진율
  const categoryStats = useMemo(() => {
    return DEFAULT_CATEGORIES.map(cat => {
      const spent = categorySpending[cat.name] || 0;
      const budget = categoryBudgets[cat.name] || 0;
      const percent = budget > 0 ? formatPercent(spent, budget) : 0;
      return { ...cat, spent, budget, percent };
    }).sort((a, b) => b.spent - a.spent);
  }, [categorySpending, categoryBudgets]);

  // 일별 지출 데이터
  const dailyData = useMemo(() => {
    const data = {};
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      data[d.toISOString().split('T')[0]] = 0;
    }
    transactions.filter(t => t.amount > 0).forEach(t => {
      const key = t.date.toISOString().split('T')[0];
      if (data[key] !== undefined) data[key] += t.amount;
    });
    return data;
  }, [transactions, start, end]);

  // 소비 습관 분석
  const habitAnalysis = useMemo(() => {
    const expenses = transactions.filter(t => t.amount > 0 && !t.excludeFromBudget);
    if (expenses.length === 0) return null;

    // 요일별 지출 패턴
    const dayOfWeek = [0, 0, 0, 0, 0, 0, 0];
    const dayCount = [0, 0, 0, 0, 0, 0, 0];
    expenses.forEach(t => {
      const day = t.date.getDay();
      dayOfWeek[day] += (t.groupPayment ? t.groupPayment.myShare : t.amount);
      dayCount[day]++;
    });
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    const avgByDay = dayOfWeek.map((total, i) => ({
      day: dayNames[i],
      avg: dayCount[i] > 0 ? Math.round(total / dayCount[i]) : 0,
      total: total,
      count: dayCount[i],
    }));
    const peakDay = avgByDay.reduce((max, d) => d.total > max.total ? d : max, avgByDay[0]);

    // 카테고리 트렌드 (이번 주 vs 지난 주)
    const currentWeek = getBusinessWeek(new Date());
    const thisWeekExpenses = expenses.filter(t => getBusinessWeek(t.date) === currentWeek);
    const lastWeekExpenses = expenses.filter(t => getBusinessWeek(t.date) === currentWeek - 1);
    const thisWeekTotal = thisWeekExpenses.reduce((s, t) => s + (t.groupPayment ? t.groupPayment.myShare : t.amount), 0);
    const lastWeekTotal = lastWeekExpenses.reduce((s, t) => s + (t.groupPayment ? t.groupPayment.myShare : t.amount), 0);
    const weekChange = lastWeekTotal > 0 ? Math.round(((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100) : 0;

    // 평균 거래 금액
    const avgAmount = Math.round(expenses.reduce((s, t) => s + (t.groupPayment ? t.groupPayment.myShare : t.amount), 0) / expenses.length);

    // 소비 점수 (100점 만점)
    const totalBudget = budget?.totalBudget || 500000;
    const totalSpent = expenses.reduce((s, t) => s + (t.groupPayment ? t.groupPayment.myShare : t.amount), 0);
    const spendRatio = totalSpent / totalBudget;
    let score = 100;
    if (spendRatio > 1) score = Math.max(0, 100 - (spendRatio - 1) * 200);
    else if (spendRatio > 0.8) score = 100 - (spendRatio - 0.8) * 100;
    score = Math.round(score);

    // 연속 절약 일수 (하루 권장 이하로 쓴 날)
    const dailyTarget = Math.round((totalBudget - totalSpent) / 30);
    let streak = 0;
    const sortedDays = Object.entries(dailyData).sort((a, b) => b[0].localeCompare(a[0]));
    for (const [, spent] of sortedDays) {
      if (spent <= Math.max(dailyTarget, 15000)) streak++;
      else break;
    }

    return { avgByDay, peakDay, weekChange, thisWeekTotal, lastWeekTotal, avgAmount, score, streak };
  }, [transactions, budget, dailyData]);

  // 차트 데이터
  const lineChartData = {
    labels: Object.keys(dailyData).map(d => d.slice(5)),
    datasets: [{
      label: '일별 지출',
      data: Object.values(dailyData),
      borderColor: darkMode ? '#FF8787' : '#FF6B6B',
      backgroundColor: darkMode ? 'rgba(255,135,135,0.1)' : 'rgba(255,107,107,0.1)',
      fill: true,
      tension: 0.4,
      pointRadius: 2,
      pointHoverRadius: 6,
    }]
  };

  const doughnutData = {
    labels: Object.keys(categorySpending),
    datasets: [{
      data: Object.values(categorySpending),
      backgroundColor: DEFAULT_CATEGORIES.map(c => c.color),
      borderWidth: 0,
    }]
  };

  const totalSpent = Object.values(categorySpending).reduce((a, b) => a + b, 0);

  return (
    <div className="tab-content stats-tab">
      <h2 className="tab-title">인사이트</h2>

      {/* 소비 습관 점수 */}
      {habitAnalysis && (
        <div className="card habit-score-card">
          <div className="collapsible" onClick={() => setShowHabits(!showHabits)}>
            <div className="collapsible-left">
              <Flame size={18} />
              <h3>소비 습관</h3>
            </div>
            {showHabits ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
          {showHabits && (
            <div className="habit-content">
              {/* 소비 점수 */}
              <div className="score-section">
                <div className="score-circle" style={{ '--score-color': getPercentColor(100 - habitAnalysis.score) }}>
                  <span className="score-number">{habitAnalysis.score}</span>
                  <span className="score-label">점</span>
                </div>
                <div className="score-details">
                  <div className="score-item">
                    <Award size={14} />
                    <span>절약 연속 {habitAnalysis.streak}일</span>
                  </div>
                  <div className="score-item">
                    <Target size={14} />
                    <span>평균 거래 {formatMoney(habitAnalysis.avgAmount)}원</span>
                  </div>
                  <div className={`score-item ${habitAnalysis.weekChange > 0 ? 'negative' : 'positive'}`}>
                    {habitAnalysis.weekChange > 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    <span>전주 대비 {habitAnalysis.weekChange > 0 ? '+' : ''}{habitAnalysis.weekChange}%</span>
                  </div>
                </div>
              </div>

              {/* 요일별 패턴 */}
              <div className="day-pattern">
                <span className="pattern-label">요일별 소비 패턴</span>
                <div className="day-bars">
                  {habitAnalysis.avgByDay.map(d => {
                    const maxTotal = Math.max(...habitAnalysis.avgByDay.map(x => x.total));
                    const height = maxTotal > 0 ? (d.total / maxTotal) * 100 : 0;
                    return (
                      <div key={d.day} className={`day-bar-col ${d.day === habitAnalysis.peakDay.day ? 'peak' : ''}`}>
                        <div className="day-bar" style={{ height: `${Math.max(height, 4)}%` }} />
                        <span className="day-label">{d.day}</span>
                      </div>
                    );
                  })}
                </div>
                <span className="pattern-hint">
                  {habitAnalysis.peakDay.day}요일에 가장 많이 소비해요
                </span>
              </div>

              {/* 동기부여 메시지 */}
              <div className="motivation-message">
                {habitAnalysis.score >= 80 && '🎉 훌륭해요! 소비 통제력이 뛰어나네요.'}
                {habitAnalysis.score >= 60 && habitAnalysis.score < 80 && '💪 잘하고 있어요! 조금만 더 절약해보세요.'}
                {habitAnalysis.score >= 40 && habitAnalysis.score < 60 && '⚡ 소비를 조금 줄여볼까요? 작은 습관이 큰 차이를 만들어요.'}
                {habitAnalysis.score < 40 && '🚨 예산을 크게 초과했어요. 내일부터 하루 지출 목표를 세워보세요!'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 카테고리별 예산 소진율 */}
      <div className="card">
        <div className="collapsible" onClick={() => setShowCategory(!showCategory)}>
          <div className="collapsible-left">
            <Target size={18} />
            <h3>카테고리별 예산</h3>
          </div>
          {showCategory ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>
        {showCategory && (
          <div className="category-bars">
            {categoryStats.map(cat => (
              <div key={cat.id} className="cat-bar-item">
                <div className="cat-bar-header">
                  <span className="cat-bar-name" style={{ color: cat.color }}>{cat.name}</span>
                  <span className="cat-bar-amounts">
                    {formatMoney(cat.spent)} / {formatMoney(cat.budget)}
                  </span>
                </div>
                <div className="cat-bar-track">
                  <div
                    className="cat-bar-fill"
                    style={{
                      width: `${Math.min(cat.percent, 100)}%`,
                      background: getPercentColor(cat.percent),
                    }}
                  />
                </div>
                <span className="cat-bar-percent">{cat.percent}%</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 지출 추세 */}
      <div className="card">
        <div className="collapsible" onClick={() => setShowDaily(!showDaily)}>
          <div className="collapsible-left">
            <TrendingUp size={18} />
            <h3>지출 추세</h3>
          </div>
          {showDaily ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>
        {showDaily && (
          <div className="chart-container">
            <Line data={lineChartData} options={{
              responsive: true,
              maintainAspectRatio: true,
              plugins: { legend: { display: false } },
              scales: {
                x: { ticks: { font: { size: 10 }, maxTicksLimit: 10 }, grid: { display: false } },
                y: { ticks: { callback: v => `${(v / 1000)}K` }, grid: { color: darkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' } },
              },
            }} />
          </div>
        )}
      </div>

      {/* 카테고리 비율 도넛 */}
      {totalSpent > 0 && (
        <div className="card">
          <h3>카테고리 비율</h3>
          <div className="doughnut-wrapper">
            <div className="doughnut-chart">
              <Doughnut data={doughnutData} options={{
                responsive: true,
                maintainAspectRatio: true,
                cutout: '65%',
                plugins: { legend: { display: false } },
              }} />
              <div className="doughnut-center">
                <span className="doughnut-total">{formatMoney(totalSpent)}</span>
                <span className="doughnut-label">총 지출</span>
              </div>
            </div>
            <div className="doughnut-legend">
              {categoryStats.filter(c => c.spent > 0).map(cat => (
                <div key={cat.id} className="legend-item">
                  <span className="legend-dot" style={{ background: cat.color }} />
                  <span className="legend-name">{cat.name}</span>
                  <span className="legend-value">{formatMoney(cat.spent)}</span>
                  <span className="legend-percent">{formatPercent(cat.spent, totalSpent)}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
