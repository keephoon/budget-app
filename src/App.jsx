import { useState, useEffect } from 'react';
import { db, auth, googleProvider } from './firebase';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { collection, addDoc, query, where, getDocs, updateDoc, deleteDoc, doc, orderBy, Timestamp } from 'firebase/firestore';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import './App.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Title, Tooltip, Legend);

function App() {
  // 모든 useState를 먼저 선언 (조건 없이)
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState('home');
  const [darkMode, setDarkMode] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [showDailyChart, setShowDailyChart] = useState(true);
  const [showCategoryChart, setShowCategoryChart] = useState(true);
  const [showTopSpending, setShowTopSpending] = useState(false);
  
  // 폼 상태
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState('식비');
  const [paymentMethod, setPaymentMethod] = useState('체크카드');
  const [inputType, setInputType] = useState('expense');
  const [editId, setEditId] = useState(null);

  const categories = ['식비', '교통', '쇼핑', '문화', '생활', '기타'];

  // 위트있는 멘트 목록
  const wittyMessages = [
    (amount, desc) => `${user?.displayName?.split(' ')[0] || '당신'}님, 과연 ${amount.toLocaleString()}원의 ${desc}는 꼭 필요했을까요? 🤔`,
    (amount, desc) => `${desc}에 쓴 ${amount.toLocaleString()}원이면 아프리카 어린이 ${Math.floor(amount / 30000)}명이 한 달을 살 수 있어요 😢`,
    (amount, desc) => `어제의 ${desc} ${amount.toLocaleString()}원... 과연 막차가 끊겼기 때문일까요? 🚇`,
    (amount, desc) => `${amount.toLocaleString()}원의 ${desc}를 참았더라면 지금쯤 치킨 ${Math.floor(amount / 20000)}마리를 먹을 수 있었을 텐데요 🍗`,
    (amount, desc) => `${desc}에 ${amount.toLocaleString()}원... 미래의 ${user?.displayName?.split(' ')[0] || '당신'}이 현재의 ${user?.displayName?.split(' ')[0] || '당신'}을 원망하고 있어요 💸`,
    (amount, desc) => `${amount.toLocaleString()}원의 ${desc}는 버블티 ${Math.floor(amount / 5500)}잔의 가치가 있었나요? ☕`,
    (amount, desc) => `이번 주 ${desc}에 ${amount.toLocaleString()}원... 지갑이 당신을 배신자로 기억할 거예요 👛`,
    (amount, desc) => `${desc} ${amount.toLocaleString()}원... 돼지저금통이 삐쳐서 도망갔어요 🐷💨`,
    (amount, desc) => `과연 ${amount.toLocaleString()}원의 ${desc}가 당신의 행복지수를 ${Math.floor(amount / 10000)}% 올렸을까요? 📈`,
    (amount, desc) => `${desc}에 ${amount.toLocaleString()}원 쓸 바에야 차라리 ${Math.floor(amount / 1000)}개의 복권을 사는 게 나았을지도... 🎰`
  ];

  // 모든 useEffect도 먼저 선언
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
      if (currentUser) {
        loadTransactions(currentUser.uid);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('darkMode');
    if (saved) {
      setDarkMode(saved === 'true');
    }
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
    localStorage.setItem('darkMode', darkMode);
  }, [darkMode]);

  // 함수들
  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      alert('로그인 실패: ' + error.message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setTransactions([]);
    } catch (error) {
      alert('로그아웃 실패: ' + error.message);
    }
  };

  const getBusinessMonthStr = (date) => {
    let d = new Date(date);
    let day = d.getDay();
    if (day === 0) day = 7;
    d.setDate(d.getDate() - day + 4);
    return d.toISOString().slice(0, 7);
  };

  const getBusinessMonthPeriod = (year, month) => {
    let firstDayOfMonth = new Date(year, month, 1);
    let day = firstDayOfMonth.getDay();
    if (day === 0) day = 7;
    let firstThursday = new Date(year, month, 1 + (4 - day + 7) % 7);
    let startDate = new Date(firstThursday);
    startDate.setDate(firstThursday.getDate() - 3);
    
    let lastDayOfMonth = new Date(year, month + 1, 0);
    day = lastDayOfMonth.getDay();
    if (day === 0) day = 7;
    let lastThursday = new Date(year, month, lastDayOfMonth.getDate() - (day - 4 + 7) % 7);
    let endDate = new Date(lastThursday);
    endDate.setDate(lastThursday.getDate() + 3);
    endDate.setHours(23, 59, 59, 999);
    return { start: startDate, end: endDate };
  };

  const getBusinessWeek = (date) => {
    const d = new Date(date);
    const monthStr = getBusinessMonthStr(date);
    const [year, month] = monthStr.split('-').map(Number);
    const period = getBusinessMonthPeriod(year, month - 1);
    const diffTime = d.getTime() - period.start.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return Math.floor(diffDays / 7) + 1;
  };

  const loadTransactions = async (userId) => {
    try {
      const currentMonth = getBusinessMonthStr(new Date());
      const [year, month] = currentMonth.split('-').map(Number);
      const period = getBusinessMonthPeriod(year, month - 1);

      const q = query(
        collection(db, `users/${userId}/transactions`),
        where('date', '>=', Timestamp.fromDate(period.start)),
        where('date', '<=', Timestamp.fromDate(period.end)),
        orderBy('date', 'desc')
      );
      
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
        date: doc.data().date.toDate()
      }));
      
      setTransactions(data);
    } catch (error) {
      console.error('데이터 로드 실패:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    
    const finalAmount = inputType === 'income' ? -Math.abs(Number(amount)) : Math.abs(Number(amount));
    const dateObj = new Date(date);
    
    const data = {
      date: Timestamp.fromDate(dateObj),
      amount: finalAmount,
      desc,
      category,
      paymentMethod,
      businessMonth: getBusinessMonthStr(dateObj),
      businessWeek: getBusinessWeek(dateObj),
      createdAt: Timestamp.now()
    };

    try {
      if (editId) {
        await updateDoc(doc(db, `users/${user.uid}/transactions`, editId), data);
      } else {
        await addDoc(collection(db, `users/${user.uid}/transactions`), data);
      }
      
      resetForm();
      loadTransactions(user.uid);
      setCurrentTab('home');
    } catch (error) {
      alert('저장 실패: ' + error.message);
    }
  };

  const handleEdit = (transaction) => {
    setEditId(transaction.id);
    setDate(transaction.date.toISOString().split('T')[0]);
    setAmount(Math.abs(transaction.amount));
    setDesc(transaction.desc);
    setCategory(transaction.category);
    setPaymentMethod(transaction.paymentMethod);
    setInputType(transaction.amount < 0 ? 'income' : 'expense');
    setCurrentTab('input');
  };

  const handleDelete = async () => {
    if (!confirm('정말 삭제하시겠습니까?')) return;
    if (!user) return;
    
    try {
      await deleteDoc(doc(db, `users/${user.uid}/transactions`, editId));
      resetForm();
      loadTransactions(user.uid);
    } catch (error) {
      alert('삭제 실패: ' + error.message);
    }
  };

  const resetForm = () => {
    setEditId(null);
    setDate(new Date().toISOString().split('T')[0]);
    setAmount('');
    setDesc('');
    setCategory('식비');
    setPaymentMethod('체크카드');
    setInputType('expense');
  };

  const exportToSheets = () => {
    const csv = ['날짜,금액,내용,카테고리,결제수단'];
    transactions.forEach(t => {
      csv.push(`${t.date.toLocaleDateString()},${t.amount},${t.desc},${t.category},${t.paymentMethod}`);
    });
    const blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `가계부_${getBusinessMonthStr(new Date())}.csv`;
    a.click();
  };

  // CSV 가져오기 함수
  const handleImportCSV = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target.result;
      const lines = text.split('\n');
      
      let successCount = 0;
      let errorCount = 0;

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        
        const values = lines[i].split(',');
        
        try {
          // B열: 날짜
          const dateStr = values[1]?.trim();
          if (!dateStr) continue;
          
          // C열: 금액
          const amount = parseFloat(values[2]?.trim() || '0');
          
          // D열: 내용
          const desc = values[3]?.trim() || '';
          
          // E열: 카테고리
          let category = values[4]?.trim() || '기타';
          
          // 카테고리 매핑
          const categoryMap = {
            '커피': '식비', '카페': '식비', '식사': '식비', '외식': '식비', '음료': '식비', '술': '식비',
            '택시': '교통', '버스': '교통', '지하철': '교통', '주유': '교통',
            '쇼핑': '쇼핑', '의류': '쇼핑',
            '영화': '문화', '도서': '문화', '취미': '문화',
            '생활용품': '생활', '마트': '생활', '의료': '생활', '통신': '생활'
          };
          
          for (let key in categoryMap) {
            if (category.includes(key)) {
              category = categoryMap[key];
              break;
            }
          }
          
          // F열: 결제수단
          let paymentMethod = values[5]?.trim() || '체크카드';
          if (paymentMethod.includes('신용')) paymentMethod = '신용카드';
          else if (paymentMethod.includes('이체')) paymentMethod = '이체';
          else if (paymentMethod.includes('독서')) paymentMethod = '독서비';
          else paymentMethod = '체크카드';
          
          // 날짜 파싱
          const dateParts = dateStr.split('-');
          const year = parseInt(dateParts[0]);
          const month = parseInt(dateParts[1]) - 1;
          const day = parseInt(dateParts[2]);
          const dateObj = new Date(year, month, day);
          
          // Firebase에 저장
          const data = {
            date: Timestamp.fromDate(dateObj),
            amount: amount,
            desc: desc,
            category: category,
            paymentMethod: paymentMethod,
            businessMonth: getBusinessMonthStr(dateObj),
            businessWeek: getBusinessWeek(dateObj),
            createdAt: Timestamp.now()
          };
          
          await addDoc(collection(db, `users/${user.uid}/transactions`), data);
          successCount++;
          
        } catch (error) {
          errorCount++;
          console.error('데이터 저장 실패:', error);
        }
      }
      
      alert(`✅ 가져오기 완료!\n성공: ${successCount}건\n실패: ${errorCount}건`);
      loadTransactions(user.uid);
      event.target.value = ''; // 파일 입력 초기화
    };
    
    reader.readAsText(file, 'UTF-8');
  };

  // 계산 (user가 있을 때만)
  const currentMonth = getBusinessMonthStr(new Date());
  const [year, month] = currentMonth.split('-').map(Number);
  const period = getBusinessMonthPeriod(year, month - 1);

  const totalBudget = 500000;
  const totalSpent = transactions
    .filter(t => t.amount > 0 && t.paymentMethod !== '독서비')
    .reduce((sum, t) => sum + t.amount, 0);
  const remaining = totalBudget - totalSpent;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysLeft = Math.max(1, Math.ceil((period.end - today) / (1000 * 60 * 60 * 24)));
  const dailyAvailable = Math.round(remaining / daysLeft);
  const percent = Math.round((totalSpent / totalBudget) * 100);

  const todayStart = new Date(today);
  const todayEnd = new Date(today);
  todayEnd.setHours(23, 59, 59, 999);
  const todaySpent = transactions
    .filter(t => t.date >= todayStart && t.date <= todayEnd && t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);

  const currentWeek = getBusinessWeek(new Date());
  const thisWeekTransactions = transactions
    .filter(t => {
      const week = getBusinessWeek(t.date);
      return week === currentWeek && t.amount > 0;
    })
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const getWittyMessage = () => {
    if (thisWeekTransactions.length === 0) return null;
    const topSpend = thisWeekTransactions[0];
    const randomMsg = wittyMessages[Math.floor(Math.random() * wittyMessages.length)];
    return randomMsg(topSpend.amount, topSpend.desc);
  };

  const getDailyChartData = () => {
    const dailyData = {};
    const start = new Date(period.start);
    const end = new Date(period.end);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().split('T')[0];
      dailyData[key] = 0;
    }
    
    transactions.filter(t => t.amount > 0).forEach(t => {
      const key = t.date.toISOString().split('T')[0];
      if (dailyData[key] !== undefined) {
        dailyData[key] += t.amount;
      }
    });
    
    return {
      labels: Object.keys(dailyData).map(d => d.slice(5)),
      datasets: [{
        label: '일별 지출',
        data: Object.values(dailyData),
        borderColor: darkMode ? '#FF8787' : '#FF6B6B',
        backgroundColor: darkMode ? 'rgba(255, 135, 135, 0.1)' : 'rgba(255, 107, 107, 0.1)',
        tension: 0.4
      }]
    };
  };

  const getCategoryChartData = () => {
    const categoryData = {};
    transactions.filter(t => t.amount > 0).forEach(t => {
      categoryData[t.category] = (categoryData[t.category] || 0) + t.amount;
    });
    
    return {
      labels: Object.keys(categoryData),
      datasets: [{
        data: Object.values(categoryData),
        backgroundColor: [
          '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'
        ]
      }]
    };
  };

  // 로딩 화면
  if (loading) {
    return <div className="loading">로딩 중...</div>;
  }

  // 로그인 화면
  if (!user) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <h1>🧚 소비통제요정</h1>
          <p>당신의 지출을 현명하게 관리해드립니다</p>
          <button onClick={handleLogin} className="google-login-btn">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Google로 시작하기
          </button>
        </div>
      </div>
    );
  }

  // 렌더링 함수들
  const renderHome = () => (
    <div className="tab-content">
      <div className="header">
        <div className="user-info">
          <img src={user.photoURL} alt="profile" className="profile-pic" />
          <span>안녕하세요, {user.displayName?.split(' ')[0] || '사용자'}님</span>
        </div>
      </div>

      {getWittyMessage() && (
        <div className="witty-message">
          💭 {getWittyMessage()}
        </div>
      )}

      <div className="card main-card">
        <div className="card-header">
          <span className="badge">{currentMonth}</span>
          <span>소진율 {percent}%</span>
        </div>
        
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${Math.min(percent, 100)}%` }}></div>
        </div>

        <div className="dashboard-grid">
          <div className="dashboard-item">
            <span className="label">📌 월 예산</span>
            <span className="value">{totalBudget.toLocaleString()}</span>
          </div>
          <div className="dashboard-item">
            <span className="label">💸 사용액</span>
            <span className="value">{totalSpent.toLocaleString()}</span>
          </div>
        </div>

        <div className="summary">
          <div>
            <span>💰 남은 예산</span>
            <span className="big">{remaining.toLocaleString()}원</span>
          </div>
          <div>
            <span>📅 하루 권장</span>
            <span className="big yellow">{dailyAvailable.toLocaleString()}원</span>
          </div>
        </div>
      </div>

      <div className="card today-card">
        <h3>📅 오늘 ({today.getMonth() + 1}월 {today.getDate()}일)</h3>
        <div className="today-amount">
          <span>지출: {todaySpent.toLocaleString()}원</span>
        </div>
      </div>

      <div className="card">
        <h3>📝 최근 내역</h3>
        <div className="history-list">
          {transactions.slice(0, 5).map(t => (
            <div key={t.id} className="history-item" onClick={() => handleEdit(t)}>
              <div>
                <div className="desc">{t.desc}</div>
                <div className="meta">
                  <span className={`method ${t.paymentMethod}`}>{t.paymentMethod}</span>
                  {t.date.toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit' })} · {t.category}
                </div>
              </div>
              <div className={`amount ${t.amount < 0 ? 'income' : ''}`}>
                {t.amount < 0 ? '+' : '-'}{Math.abs(t.amount).toLocaleString()}
              </div>
            </div>
          ))}
          {transactions.length === 0 && (
            <p className="empty">아직 기록이 없습니다</p>
          )}
        </div>
      </div>
    </div>
  );

  const renderStats = () => (
    <div className="tab-content">
      <h2>📊 통계</h2>

      <div className="card">
        <div className="collapsible-header" onClick={() => setShowDailyChart(!showDailyChart)}>
          <h3>📈 일별 지출 추세</h3>
          <span>{showDailyChart ? '▼' : '▶'}</span>
        </div>
        {showDailyChart && (
          <div className="chart-container">
            <Line data={getDailyChartData()} options={{ responsive: true, maintainAspectRatio: true }} />
          </div>
        )}
      </div>

      <div className="card">
        <div className="collapsible-header" onClick={() => setShowCategoryChart(!showCategoryChart)}>
          <h3>🎯 카테고리별 지출</h3>
          <span>{showCategoryChart ? '▼' : '▶'}</span>
        </div>
        {showCategoryChart && (
          <div className="chart-container">
            <Doughnut data={getCategoryChartData()} options={{ responsive: true, maintainAspectRatio: true }} />
          </div>
        )}
      </div>

      <div className="card">
        <div className="collapsible-header" onClick={() => setShowTopSpending(!showTopSpending)}>
          <h3>💸 이번 주 가장 큰 지출 TOP 5</h3>
          <span>{showTopSpending ? '▼' : '▶'}</span>
        </div>
        {showTopSpending && (
          <div className="top-spending-list">
            {thisWeekTransactions.map((t, idx) => (
              <div key={t.id} className="top-spending-item">
                <span className="rank">{idx + 1}</span>
                <div className="info">
                  <div className="desc">{t.desc}</div>
                  <div className="date">{t.date.toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit' })}</div>
                </div>
                <div className="amount">-{t.amount.toLocaleString()}원</div>
              </div>
            ))}
            {thisWeekTransactions.length === 0 && (
              <p className="empty">이번 주 지출이 없습니다</p>
            )}
          </div>
        )}
      </div>

      <div className="card insight-card">
        <h3>💡 절약 인사이트</h3>
        <div className="insights">
          {percent > 100 && <p>⚠️ 예산을 {percent - 100}% 초과했어요!</p>}
          {percent <= 80 && <p>💪 훌륭해요! 예산의 {100 - percent}%를 아꼈어요!</p>}
          {dailyAvailable < 10000 && <p>🎯 하루 권장 지출이 {dailyAvailable.toLocaleString()}원이에요. 신중하게!</p>}
        </div>
      </div>
    </div>
  );

  const renderInput = () => (
    <div className="tab-content">
      <div className="card">
        <h2>💰 새 기록 추가</h2>
        <form onSubmit={handleSubmit}>
          <input 
            type="date" 
            value={date} 
            onChange={(e) => setDate(e.target.value)}
            required 
          />

          <div className="payment-methods">
            <label>💳 결제수단</label>
            <div className="btn-group">
              {['체크카드', '신용카드', '이체', '독서비'].map(method => (
                <label key={method} className={paymentMethod === method ? 'active' : ''}>
                  <input
                    type="radio"
                    value={method}
                    checked={paymentMethod === method}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />
                  {method}
                </label>
              ))}
            </div>
            <small>* 독서비는 예산 차감 제외</small>
          </div>

          <div className="btn-group type-group">
            <label className={inputType === 'expense' ? 'active' : ''}>
              <input
                type="radio"
                value="expense"
                checked={inputType === 'expense'}
                onChange={(e) => setInputType(e.target.value)}
              />
              지출 (-)
            </label>
            <label className={inputType === 'income' ? 'active' : ''}>
              <input
                type="radio"
                value="income"
                checked={inputType === 'income'}
                onChange={(e) => setInputType(e.target.value)}
              />
              수입/취소 (+)
            </label>
          </div>

          <div className="money-buttons">
            {[1000, 5000, 10000, 50000].map(val => (
              <button 
                key={val}
                type="button" 
                onClick={() => setAmount(String((Number(amount) || 0) + val))}
              >
                +{(val/1000)}천
              </button>
            ))}
            <button type="button" onClick={() => setAmount('')} className="clear">C</button>
          </div>

          <input
            type="number"
            placeholder="금액"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            className="amount-input"
          />

          <div className="row">
            <input
              type="text"
              placeholder="내용"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              required
            />
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="submit-btn">
            {editId ? '✏️ 수정하기' : '✅ 기록하기'}
          </button>
          
          {editId && (
            <>
              <button type="button" onClick={handleDelete} className="delete-btn">🗑️삭제</button>
              <button type="button" onClick={resetForm} className="cancel-btn">취소</button>
            </>
          )}
        </form>
      </div>
    </div>
  );

  const renderSettings = () => (
    <div className="tab-content">
      <div className="card">
        <h3>프로필</h3>
        <div className="profile-section">
          <img src={user.photoURL} alt="profile" className="profile-pic-large" />
          <p className="profile-name">{user.displayName}</p>
          <p className="profile-email">{user.email}</p>
          <button onClick={handleLogout} className="logout-btn">로그아웃</button>
        </div>
      </div>

      <div className="card">
        <h3>앱 설정</h3>
        <div className="setting-item">
          <span>🌙 다크모드</span>
          <label className="switch">
            <input 
              type="checkbox" 
              checked={darkMode} 
              onChange={(e) => setDarkMode(e.target.checked)}
            />
            <span className="slider"></span>
          </label>
        </div>
      </div>

      <div className="card">
        <h3>데이터 관리</h3>
        <label htmlFor="csv-import" className="action-btn" style={{cursor: 'pointer'}}>
          📥 CSV 가져오기 (구글시트 데이터)
        </label>
        <input 
          id="csv-import"
          type="file" 
          accept=".csv" 
          onChange={handleImportCSV}
          style={{display: 'none'}}
        />
        <button onClick={exportToSheets} className="action-btn">
          📤 CSV로 내보내기
        </button>
      </div>

      <div className="card">
        <p className="version">📱 소비통제요정 v1.0.0</p>
      </div>
    </div>
  );

  return (
    <div className="app">
      <div className="content">
        {currentTab === 'home' && renderHome()}
        {currentTab === 'stats' && renderStats()}
        {currentTab === 'input' && renderInput()}
        {currentTab === 'settings' && renderSettings()}
      </div>

      <nav className="bottom-nav">
        <button 
          className={currentTab === 'home' ? 'active' : ''} 
          onClick={() => setCurrentTab('home')}
        >
          <span className="icon">🏠</span>
          <span className="label">홈</span>
        </button>
        <button 
          className={currentTab === 'stats' ? 'active' : ''} 
          onClick={() => setCurrentTab('stats')}
        >
          <span className="icon">📊</span>
          <span className="label">통계</span>
        </button>
        <button 
          className={currentTab === 'input' ? 'active' : ''} 
          onClick={() => { setCurrentTab('input'); resetForm(); }}
        >
          <span className="icon">➕</span>
          <span className="label">입력</span>
        </button>
        <button 
          className={currentTab === 'settings' ? 'active' : ''} 
          onClick={() => setCurrentTab('settings')}
        >
          <span className="icon">⚙️</span>
          <span className="label">설정</span>
        </button>
      </nav>
    </div>
  );
}

export default App;