import { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, addDoc, query, where, getDocs, updateDoc, deleteDoc, doc, orderBy, Timestamp } from 'firebase/firestore';
import './App.css';

function App() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // 폼 상태
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState('식비');
  const [paymentMethod, setPaymentMethod] = useState('체크카드');
  const [inputType, setInputType] = useState('expense');
  const [editId, setEditId] = useState(null);

  const categories = ['식비', '교통', '쇼핑', '문화', '기타'];

  // 사업 월 계산 (기존 로직 유지)
  const getBusinessMonthStr = (date) => {
    let d = new Date(date);
    let day = d.getDay();
    if (day === 0) day = 7;
    d.setDate(d.getDate() - day + 4);
    return d.toISOString().slice(0, 7);
  };

  const currentMonth = getBusinessMonthStr(new Date());

  // 기간 계산 (기존 로직 유지)
  const getBusinessMonthPeriod = (yearMonth) => {
    const [year, month] = yearMonth.split('-').map(Number);
    let firstDayOfMonth = new Date(year, month - 1, 1);
    let day = firstDayOfMonth.getDay();
    if (day === 0) day = 7;
    let firstThursday = new Date(year, month - 1, 1 + (4 - day + 7) % 7);
    let startDate = new Date(firstThursday);
    startDate.setDate(firstThursday.getDate() - 3);
    
    let lastDayOfMonth = new Date(year, month, 0);
    day = lastDayOfMonth.getDay();
    if (day === 0) day = 7;
    let lastThursday = new Date(year, month - 1, lastDayOfMonth.getDate() - (day - 4 + 7) % 7);
    let endDate = new Date(lastThursday);
    endDate.setDate(lastThursday.getDate() + 3);
    endDate.setHours(23, 59, 59, 999);
    
    return { start: startDate, end: endDate };
  };

  const period = getBusinessMonthPeriod(currentMonth);

  // 데이터 로드
  useEffect(() => {
    loadTransactions();
  }, []);

  const loadTransactions = async () => {
    try {
      const q = query(
        collection(db, 'transactions'),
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
      setLoading(false);
    } catch (error) {
      console.error('데이터 로드 실패:', error);
      setLoading(false);
    }
  };

  // 통계 계산
  const totalBudget = 500000;
  const totalSpent = transactions
    .filter(t => t.amount > 0 && t.paymentMethod !== '독서비')
    .reduce((sum, t) => sum + t.amount, 0);
  const realTotalSpent = transactions
    .filter(t => t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);
  const remaining = totalBudget - totalSpent;
  const today = new Date();
  const daysLeft = Math.max(1, Math.ceil((period.end - today) / (1000 * 60 * 60 * 24)));
  const dailyAvailable = Math.round(remaining / daysLeft);
  const percent = Math.round((totalSpent / totalBudget) * 100);

  // 제출 처리
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const finalAmount = inputType === 'income' ? -Math.abs(Number(amount)) : Math.abs(Number(amount));
    const dateObj = new Date(date);
    
    const data = {
      date: Timestamp.fromDate(dateObj),
      amount: finalAmount,
      desc,
      category,
      paymentMethod,
      businessMonth: getBusinessMonthStr(dateObj),
      createdAt: Timestamp.now()
    };

    try {
      if (editId) {
        await updateDoc(doc(db, 'transactions', editId), data);
      } else {
        await addDoc(collection(db, 'transactions'), data);
      }
      
      resetForm();
      loadTransactions();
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
    window.scrollTo(0, 0);
  };

  const handleDelete = async () => {
    if (!confirm('정말 삭제하시겠습니까?')) return;
    
    try {
      await deleteDoc(doc(db, 'transactions', editId));
      resetForm();
      loadTransactions();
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

  if (loading) {
    return <div className="loading">데이터 로딩 중...</div>;
  }

  return (
    <div className="container">
      {/* 대시보드 카드 */}
      <div className="card main-card">
        <div className="card-header">
          <span className="badge">{currentMonth}</span>
          <span>소진율 {percent}%</span>
        </div>
        
        <div className="dashboard-grid">
          <div className="dashboard-item">
            <span className="label">📌 월 예산</span>
            <span className="value">{totalBudget.toLocaleString()}</span>
          </div>
          <div className="dashboard-item">
            <span className="label">💸 사용액 (예산차감)</span>
            <span className="value">{totalSpent.toLocaleString()}</span>
          </div>
        </div>

        <div className="summary">
          <div>
            <span>남은 예산</span>
            <span className="big">{remaining.toLocaleString()}</span>
          </div>
          <div>
            <span>하루 권장 지출</span>
            <span className="big yellow">{dailyAvailable.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* 입력 폼 */}
      <div className="card">
        <form onSubmit={handleSubmit}>
          <input 
            type="date" 
            value={date} 
            onChange={(e) => setDate(e.target.value)}
            required 
          />

          <div className="payment-methods">
            <label>결제 수단</label>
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

          <div className="btn-group">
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
            {editId ? '수정하기' : '기록하기'}
          </button>
          
          {editId && (
            <>
              <button type="button" onClick={handleDelete} className="delete-btn">삭제</button>
              <button type="button" onClick={resetForm} className="cancel-btn">취소</button>
            </>
          )}
        </form>
      </div>

      {/* 거래 내역 */}
      <div className="card">
        <h3>📅 최근 내역</h3>
        {transactions.length === 0 ? (
          <p className="empty">내역이 없습니다.</p>
        ) : (
          <div className="history-list">
            {transactions.slice(0, 10).map(t => (
              <div key={t.id} className="history-item" onClick={() => handleEdit(t)}>
                <div>
                  <div className="desc">{t.desc}</div>
                  <div className="meta">
                    <span className={`method ${t.paymentMethod}`}>{t.paymentMethod}</span>
                    {t.date.toLocaleDateString('ko-KR', { month: '2-digit', day: '2-digit' })} · {t.category}
                  </div>
                </div>
                <div className={`amount ${t.amount < 0 ? 'income' : ''}`}>
                  {t.amount < 0 ? '+' : ''}{Math.abs(t.amount).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;