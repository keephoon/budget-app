import { useState, useEffect } from 'react';
import { useAuth } from './hooks/useAuth';
import { useTransactions } from './hooks/useTransactions';
import { useAccounts } from './hooks/useAccounts';
import { useBudget } from './hooks/useBudget';
import BottomNav from './components/BottomNav';
import BottomSheet from './components/BottomSheet';
import HomeTab from './components/HomeTab';
import InputTab from './components/InputTab';
import StatsTab from './components/StatsTab';
import AssetsTab from './components/AssetsTab';
import SettingsTab from './components/SettingsTab';
import { getBusinessMonthStr, getBusinessWeek } from './utils/businessMonth';
import { CSV_CATEGORY_MAP } from './utils/constants';
import { Timestamp, collection, addDoc } from 'firebase/firestore';
import { db } from './firebase';
import './App.css';

// DEV_MODE: ?dev 파라미터로 Firebase 없이 UI 확인
const DEV_MODE = import.meta.env.DEV && new URLSearchParams(window.location.search).has('dev');

function App() {
  const { user, loading: authLoading, login, logout } = useAuth();
  const userId = DEV_MODE ? 'dev-user' : user?.uid;

  const {
    transactions, addTransaction, updateTransaction,
    deleteTransaction, settleGroupPayment, loadTransactions
  } = useTransactions(DEV_MODE ? null : userId);

  const { accounts, addAccount, updateAccount, deleteAccount } = useAccounts(DEV_MODE ? null : userId);

  const {
    budget, recurring, updateTotalBudget, updateCategoryBudget,
    addRecurring, removeRecurring, editRecurring,
  } = useBudget(DEV_MODE ? null : userId);

  const [currentTab, setCurrentTab] = useState('home');
  const [showInputSheet, setShowInputSheet] = useState(false);
  const [editTx, setEditTx] = useState(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('darkMode') === 'true');

  useEffect(() => {
    document.body.classList.toggle('dark-mode', darkMode);
    localStorage.setItem('darkMode', darkMode);
  }, [darkMode]);

  const handleTabChange = (tab) => {
    if (tab === 'input') {
      setEditTx(null);
      setShowInputSheet(true);
    } else {
      setCurrentTab(tab);
    }
  };

  const handleSubmit = async (txData, editId) => {
    if (editId) {
      await updateTransaction(editId, txData);
    } else {
      await addTransaction(txData);
    }
    setShowInputSheet(false);
    setEditTx(null);
  };

  const handleEdit = (tx) => {
    setEditTx(tx);
    setShowInputSheet(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('정말 삭제하시겠습니까?')) return;
    await deleteTransaction(id);
  };

  const handleSettle = (tx) => {
    // TODO: 정산 모달 구현
    alert(`정산 대기: ${(tx.groupPayment.total - tx.groupPayment.myShare).toLocaleString()}원`);
  };

  const handleBulkAdd = async (items) => {
    let success = 0;
    for (const item of items) {
      try {
        const dateObj = item.date ? new Date(item.date + 'T12:00:00') : new Date();
        await addTransaction({
          date: dateObj, amount: item.amount, desc: item.desc,
          category: item.category || '기타', accountId: 'check', accountName: '체크카드',
          type: 'expense', excludeFromBudget: false, tags: [],
        });
        success++;
      } catch (e) { console.error(e); }
    }
    alert(`${success}/${items.length}건 등록 완료!`);
  };

  const handleExport = () => {
    const csv = ['날짜,금액,내용,카테고리,결제수단,태그,예산제외'];
    (DEV_MODE ? devTransactions : transactions).forEach(t => {
      csv.push([
        t.date.toLocaleDateString(), t.amount, t.desc, t.category,
        t.accountName || '체크카드', (t.tags || []).join(';'),
        t.excludeFromBudget ? 'Y' : 'N',
      ].join(','));
    });
    const blob = new Blob(['\uFEFF' + csv.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `가계부_${getBusinessMonthStr(new Date())}.csv`;
    a.click();
  };

  const handleImport = (event) => {
    const file = event.target.files[0];
    if (!file || !user) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const lines = e.target.result.split('\n');
      let success = 0, fail = 0;
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const v = lines[i].split(',');
        try {
          const dateStr = v[1]?.trim();
          if (!dateStr) continue;
          const amount = parseFloat(v[2]?.trim() || '0');
          let cat = v[4]?.trim() || '기타';
          for (const [k, m] of Object.entries(CSV_CATEGORY_MAP)) {
            if (cat.includes(k)) { cat = m; break; }
          }
          let pm = v[5]?.trim() || '체크카드';
          if (pm.includes('신용')) pm = '신용카드';
          else if (pm.includes('이체')) pm = '이체';
          else if (pm.includes('독서')) pm = '독서비';
          else pm = '체크카드';
          const parts = dateStr.split('-');
          const dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
          await addDoc(collection(db, `users/${user.uid}/transactions`), {
            date: Timestamp.fromDate(dateObj), amount, desc: v[3]?.trim() || '',
            category: cat, accountId: pm === '신용카드' ? 'credit' : pm === '이체' ? 'transfer' : pm === '독서비' ? 'book' : 'check',
            accountName: pm, type: amount < 0 ? 'income' : 'expense',
            excludeFromBudget: pm === '독서비', tags: [],
            businessMonth: getBusinessMonthStr(dateObj), businessWeek: getBusinessWeek(dateObj),
            sheetSynced: false, createdAt: Timestamp.now(),
          });
          success++;
        } catch { fail++; }
      }
      alert(`가져오기 완료! 성공: ${success}건, 실패: ${fail}건`);
      loadTransactions();
      event.target.value = '';
    };
    reader.readAsText(file, 'UTF-8');
  };

  // Dev mode 더미 데이터
  const now = new Date();
  const devTransactions = [
    { id: '1', date: now, amount: 8500, desc: '점심 김치찌개', category: '식비', accountId: 'check', accountName: '체크카드', type: 'expense', excludeFromBudget: false, tags: [], businessMonth: getBusinessMonthStr(now), businessWeek: getBusinessWeek(now) },
    { id: '2', date: now, amount: 15000, desc: '택시', category: '교통', accountId: 'credit', accountName: '신용카드', type: 'expense', excludeFromBudget: false, tags: [], businessMonth: getBusinessMonthStr(now), businessWeek: getBusinessWeek(now) },
    { id: '3', date: new Date(Date.now() - 86400000), amount: 100000, desc: '회식 대납', category: '식비', accountId: 'credit', accountName: '신용카드', type: 'expense', excludeFromBudget: false, tags: [], groupPayment: { total: 100000, myShare: 25000, settled: false }, businessMonth: getBusinessMonthStr(now), businessWeek: getBusinessWeek(now) },
    { id: '4', date: new Date(Date.now() - 172800000), amount: -32000, desc: '대납 정산', category: '기타', accountId: 'check', accountName: '체크카드', type: 'income', excludeFromBudget: false, tags: ['정산'], businessMonth: getBusinessMonthStr(now), businessWeek: getBusinessWeek(now) },
    { id: '5', date: new Date(Date.now() - 259200000), amount: 89000, desc: '여행-호텔', category: '생활', accountId: 'check', accountName: '체크카드', type: 'expense', excludeFromBudget: true, tags: ['여행'], businessMonth: getBusinessMonthStr(now), businessWeek: getBusinessWeek(now) },
    { id: '6', date: new Date(Date.now() - 345600000), amount: 6300, desc: '스타벅스', category: '식비', accountId: 'check', accountName: '체크카드', type: 'expense', excludeFromBudget: false, tags: [], businessMonth: getBusinessMonthStr(now), businessWeek: getBusinessWeek(now) },
    { id: '7', date: new Date(Date.now() - 432000000), amount: 45000, desc: '마트 장보기', category: '생활', accountId: 'check', accountName: '체크카드', type: 'expense', excludeFromBudget: false, tags: [], businessMonth: getBusinessMonthStr(now), businessWeek: getBusinessWeek(now) },
  ];
  const devAccounts = [
    { id: 'check', name: '체크카드', type: 'checking', balance: 285000, includeInAssets: false },
    { id: 'credit', name: '신용카드', type: 'credit_card', balance: -113000, includeInAssets: true },
    { id: 'fixed', name: '고정비통장', type: 'checking', balance: 52300, includeInAssets: false },
    { id: 'savings1', name: '비상금통장', type: 'savings', balance: 1200000, includeInAssets: true },
    { id: 'savings2', name: '주택청약', type: 'savings', balance: 2400000, includeInAssets: true },
    { id: 'savings3', name: '청년도약', type: 'savings', balance: 5600000, includeInAssets: true },
    { id: 'invest1', name: '주식', type: 'investment', balance: 1850000, includeInAssets: true },
    { id: 'invest2', name: '채권', type: 'investment', balance: 800000, includeInAssets: true },
    { id: 'invest3', name: '코인', type: 'investment', balance: 375000, includeInAssets: true },
  ];
  const devBudget = { totalBudget: 500000, categoryBudgets: { '식비': 200000, '교통': 50000, '쇼핑': 100000, '문화': 50000, '생활': 70000, '기타': 30000 } };
  const devRecurring = [
    { id: '1', desc: 'Gemini', amount: 29000, dayOfMonth: 15, category: '생활', isActive: true },
    { id: '2', desc: '쿠팡', amount: 7900, dayOfMonth: 20, category: '생활', isActive: true },
    { id: '3', desc: '휴대폰비', amount: 42640, dayOfMonth: 25, category: '생활', isActive: true },
    { id: '4', desc: '굿노트', amount: 14000, dayOfMonth: 10, category: '문화', isActive: true },
  ];
  const devUser = { displayName: '테스트 사용자', email: 'test@test.com', photoURL: null };

  const tx = DEV_MODE ? devTransactions : transactions;
  const acc = DEV_MODE ? devAccounts : accounts;
  const bgt = DEV_MODE ? devBudget : budget;
  const rec = DEV_MODE ? devRecurring : recurring;
  const usr = DEV_MODE ? devUser : user;

  // 로딩 (스켈레톤)
  if (!DEV_MODE && authLoading) {
    return (
      <div className="loading-screen">
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-row" />
        <div className="skeleton skeleton-row" />
        <div className="skeleton skeleton-row" />
      </div>
    );
  }

  // 로그인 화면
  if (!DEV_MODE && !user) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <h1>소비통제요정</h1>
          <p>스마트한 소비 습관, 든든한 자산관리</p>
          <button onClick={login} className="google-login-btn">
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

  return (
    <div className="app">
      <div className="content">
        {currentTab === 'home' && (
          <HomeTab user={usr} transactions={tx} budget={bgt} recurring={rec}
            onEdit={handleEdit} onDelete={handleDelete} onSettle={handleSettle} onTabChange={handleTabChange} />
        )}
        {currentTab === 'stats' && (
          <StatsTab transactions={tx} budget={bgt} darkMode={darkMode} />
        )}
        {currentTab === 'assets' && (
          <AssetsTab accounts={acc} transactions={tx} userId={userId} onUpdateAccount={updateAccount} />
        )}
        {currentTab === 'settings' && (
          <SettingsTab user={usr} darkMode={darkMode} setDarkMode={setDarkMode}
            budget={bgt} recurring={rec}
            onUpdateBudget={updateTotalBudget} onUpdateCategoryBudget={updateCategoryBudget}
            onAddRecurring={addRecurring} onRemoveRecurring={removeRecurring} onEditRecurring={editRecurring}
            accounts={acc} onAddAccount={addAccount} onUpdateAccount={updateAccount} onDeleteAccount={deleteAccount}
            onExport={handleExport} onImport={handleImport} onLogout={logout} onBulkAdd={handleBulkAdd} />
        )}
      </div>

      <BottomSheet isOpen={showInputSheet}
        onClose={() => { setShowInputSheet(false); setEditTx(null); }}
        title={editTx ? '거래 수정' : '새 거래'}>
        <InputTab accounts={acc} onSubmit={handleSubmit} editTransaction={editTx}
          onCancel={() => { setShowInputSheet(false); setEditTx(null); }} />
      </BottomSheet>

      <BottomNav currentTab={currentTab} onTabChange={handleTabChange} />
    </div>
  );
}

export default App;
