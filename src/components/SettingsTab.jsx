import { useState } from 'react';
import { Moon, DollarSign, CreditCard, RefreshCw, Link, Download, Upload, LogOut, Plus, X, Edit3, Check, ChevronRight, FileText, Zap } from 'lucide-react';
import { formatMoney } from '../utils/formatters';
import { getGasUrl, setGasUrl, isGasConfigured } from '../utils/sheetSync';
import { DEFAULT_CATEGORIES } from '../utils/constants';

export default function SettingsTab({
  user, darkMode, setDarkMode, budget, recurring,
  onUpdateBudget, onUpdateCategoryBudget,
  onAddRecurring, onRemoveRecurring, onEditRecurring,
  accounts, onAddAccount, onUpdateAccount, onDeleteAccount,
  onExport, onImport, onLogout, onBulkAdd,
}) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(budget?.totalBudget || 500000);
  const [editingCatBudget, setEditingCatBudget] = useState(null);
  const [catBudgetInput, setCatBudgetInput] = useState('');
  const [gasUrl, setGasUrlState] = useState(getGasUrl());
  const [showAddRecurring, setShowAddRecurring] = useState(false);
  const [newRecurring, setNewRecurring] = useState({ desc: '', amount: '', dayOfMonth: '', category: '생활' });
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newAccount, setNewAccount] = useState({ name: '', type: 'checking', balance: '' });

  const handleSaveBudget = () => {
    onUpdateBudget(Number(budgetInput));
    setEditingBudget(false);
  };

  const handleSaveCatBudget = () => {
    if (editingCatBudget) {
      onUpdateCategoryBudget(editingCatBudget, Number(catBudgetInput));
      setEditingCatBudget(null);
    }
  };

  const handleSaveGasUrl = () => {
    setGasUrl(gasUrl);
    alert('GAS URL이 저장되었습니다.');
  };

  const handleAddRecurring = () => {
    if (!newRecurring.desc || !newRecurring.amount) return;
    onAddRecurring({
      desc: newRecurring.desc,
      amount: Number(newRecurring.amount),
      dayOfMonth: Number(newRecurring.dayOfMonth) || 1,
      category: newRecurring.category,
      isActive: true,
    });
    setNewRecurring({ desc: '', amount: '', dayOfMonth: '', category: '생활' });
    setShowAddRecurring(false);
  };

  const handleAddAccount = () => {
    if (!newAccount.name) return;
    onAddAccount({
      name: newAccount.name,
      type: newAccount.type,
      balance: Number(newAccount.balance) || 0,
      includeInAssets: newAccount.type !== 'welfare',
      icon: 'CreditCard',
      color: '#495057',
    });
    setNewAccount({ name: '', type: 'checking', balance: '' });
    setShowAddAccount(false);
  };

  const categoryBudgets = budget?.categoryBudgets || {};

  return (
    <div className="tab-content settings-tab">
      <h2 className="tab-title">설정</h2>

      {/* 프로필 */}
      <div className="card">
        <div className="profile-section">
          {user?.photoURL && (
            <img src={user.photoURL} alt="" className="profile-avatar" referrerPolicy="no-referrer" />
          )}
          <div className="profile-info">
            <span className="profile-name">{user?.displayName}</span>
            <span className="profile-email">{user?.email}</span>
          </div>
          <button className="logout-btn" onClick={onLogout}>
            <LogOut size={16} />
          </button>
        </div>
      </div>

      {/* 다크모드 */}
      <div className="card">
        <div className="setting-row">
          <div className="setting-left">
            <Moon size={18} />
            <span>다크 모드</span>
          </div>
          <label className="switch">
            <input type="checkbox" checked={darkMode} onChange={e => setDarkMode(e.target.checked)} />
            <span className="slider" />
          </label>
        </div>
      </div>

      {/* 예산 설정 */}
      <div className="card">
        <h3><DollarSign size={18} /> 예산 설정</h3>
        <div className="setting-row">
          <span>월 총 예산</span>
          {editingBudget ? (
            <div className="inline-edit">
              <input
                type="number"
                value={budgetInput}
                onChange={e => setBudgetInput(e.target.value)}
                inputMode="numeric"
              />
              <button className="icon-btn" onClick={handleSaveBudget}><Check size={16} /></button>
              <button className="icon-btn" onClick={() => setEditingBudget(false)}><X size={16} /></button>
            </div>
          ) : (
            <button className="value-btn" onClick={() => { setEditingBudget(true); setBudgetInput(budget?.totalBudget || 500000); }}>
              {formatMoney(budget?.totalBudget || 500000)}원 <Edit3 size={14} />
            </button>
          )}
        </div>

        <div className="category-budgets">
          <span className="sub-label">카테고리별 예산</span>
          {DEFAULT_CATEGORIES.map(cat => (
            <div key={cat.id} className="setting-row small">
              <span style={{ color: cat.color }}>{cat.name}</span>
              {editingCatBudget === cat.name ? (
                <div className="inline-edit">
                  <input
                    type="number"
                    value={catBudgetInput}
                    onChange={e => setCatBudgetInput(e.target.value)}
                    inputMode="numeric"
                  />
                  <button className="icon-btn" onClick={handleSaveCatBudget}><Check size={16} /></button>
                  <button className="icon-btn" onClick={() => setEditingCatBudget(null)}><X size={16} /></button>
                </div>
              ) : (
                <button className="value-btn small" onClick={() => { setEditingCatBudget(cat.name); setCatBudgetInput(categoryBudgets[cat.name] || 0); }}>
                  {formatMoney(categoryBudgets[cat.name] || 0)}원
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 고정지출 */}
      <div className="card">
        <h3><RefreshCw size={18} /> 고정지출</h3>
        <div className="recurring-list">
          {recurring.map(r => (
            <div key={r.id} className="recurring-item">
              <div className="recurring-info">
                <span className="recurring-desc">{r.desc}</span>
                <span className="recurring-detail">매월 {r.dayOfMonth}일 · {r.category}</span>
              </div>
              <span className="recurring-amount">{formatMoney(r.amount)}원</span>
              <button className="icon-btn danger" onClick={() => onRemoveRecurring(r.id)}>
                <X size={14} />
              </button>
            </div>
          ))}
          {recurring.length > 0 && (
            <div className="recurring-total">
              합계: {formatMoney(recurring.reduce((s, r) => s + r.amount, 0))}원/월
            </div>
          )}
        </div>

        {showAddRecurring ? (
          <div className="add-form">
            <input type="text" placeholder="이름" value={newRecurring.desc} onChange={e => setNewRecurring({ ...newRecurring, desc: e.target.value })} />
            <div className="add-form-row">
              <input type="number" placeholder="금액" value={newRecurring.amount} onChange={e => setNewRecurring({ ...newRecurring, amount: e.target.value })} inputMode="numeric" />
              <input type="number" placeholder="결제일" min="1" max="31" value={newRecurring.dayOfMonth} onChange={e => setNewRecurring({ ...newRecurring, dayOfMonth: e.target.value })} inputMode="numeric" />
            </div>
            <select value={newRecurring.category} onChange={e => setNewRecurring({ ...newRecurring, category: e.target.value })}>
              {DEFAULT_CATEGORIES.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
            <div className="add-form-actions">
              <button className="btn-primary" onClick={handleAddRecurring}>추가</button>
              <button className="btn-secondary" onClick={() => setShowAddRecurring(false)}>취소</button>
            </div>
          </div>
        ) : (
          <button className="add-btn" onClick={() => setShowAddRecurring(true)}>
            <Plus size={16} /> 고정지출 추가
          </button>
        )}
      </div>

      {/* 계좌 관리 */}
      <div className="card">
        <h3><CreditCard size={18} /> 계좌 관리</h3>
        <div className="account-list">
          {accounts.map(acc => (
            <div key={acc.id} className="account-setting-item">
              <span className="account-setting-name">{acc.name}</span>
              <span className="account-setting-type">{acc.type}</span>
            </div>
          ))}
        </div>
        {showAddAccount ? (
          <div className="add-form">
            <input type="text" placeholder="계좌 이름" value={newAccount.name} onChange={e => setNewAccount({ ...newAccount, name: e.target.value })} />
            <div className="add-form-row">
              <select value={newAccount.type} onChange={e => setNewAccount({ ...newAccount, type: e.target.value })}>
                <option value="checking">입출금</option>
                <option value="savings">저축</option>
                <option value="credit_card">신용카드</option>
                <option value="investment">투자</option>
                <option value="cash">현금</option>
                <option value="welfare">복지</option>
              </select>
              <input type="number" placeholder="잔액" value={newAccount.balance} onChange={e => setNewAccount({ ...newAccount, balance: e.target.value })} inputMode="numeric" />
            </div>
            <div className="add-form-actions">
              <button className="btn-primary" onClick={handleAddAccount}>추가</button>
              <button className="btn-secondary" onClick={() => setShowAddAccount(false)}>취소</button>
            </div>
          </div>
        ) : (
          <button className="add-btn" onClick={() => setShowAddAccount(true)}>
            <Plus size={16} /> 계좌 추가
          </button>
        )}
      </div>

      {/* Google Sheets 동기화 */}
      <div className="card">
        <h3><Link size={18} /> Google Sheets 동기화</h3>
        <div className="gas-setting">
          <input
            type="url"
            className="gas-url-input"
            placeholder="GAS 배포 URL을 입력하세요"
            value={gasUrl}
            onChange={e => setGasUrlState(e.target.value)}
          />
          <button className="btn-primary" onClick={handleSaveGasUrl}>저장</button>
        </div>
        <div className="gas-status">
          {isGasConfigured() ? (
            <span className="status-connected">✅ 연결됨</span>
          ) : (
            <span className="status-disconnected">⚪ 미연결</span>
          )}
        </div>
      </div>

      {/* 데이터 관리 */}
      <div className="card">
        <h3><Download size={18} /> 데이터 관리</h3>
        <div className="data-actions">
          <label className="data-btn">
            <Upload size={16} /> CSV 가져오기
            <input type="file" accept=".csv" onChange={onImport} style={{ display: 'none' }} />
          </label>
          <button className="data-btn" onClick={onExport}>
            <Download size={16} /> CSV 내보내기
          </button>
        </div>
      </div>

      {/* 빠른 다건 입력 */}
      <BulkInput onBulkAdd={onBulkAdd} />

      <div className="app-version">
        소비통제요정 v2.0.0
      </div>
    </div>
  );
}

/* 빠른 다건 입력 컴포넌트 */
function BulkInput({ onBulkAdd }) {
  const [show, setShow] = useState(false);
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState([]);
  const [mode, setMode] = useState('text'); // text | paste

  const parseText = (input) => {
    const lines = input.trim().split('\n').filter(l => l.trim());
    const results = [];
    for (const line of lines) {
      // 패턴: 날짜(선택) 금액 설명 카테고리(선택)
      // 예: "2/15 15000 점심식사 식비" 또는 "15000 커피"
      const dateMatch = line.match(/^(\d{1,2})[\/\.\-](\d{1,2})\s+/);
      let rest = line;
      let date = '';
      if (dateMatch) {
        const m = dateMatch[1].padStart(2, '0');
        const d = dateMatch[2].padStart(2, '0');
        date = `2026-${m}-${d}`;
        rest = line.slice(dateMatch[0].length);
      }
      const amountMatch = rest.match(/(\d[\d,]*)/);
      if (!amountMatch) continue;
      const amount = Number(amountMatch[1].replace(/,/g, ''));
      const afterAmount = rest.slice(rest.indexOf(amountMatch[1]) + amountMatch[1].length).trim();
      const parts = afterAmount.split(/\s+/);
      const desc = parts[0] || '';
      const category = parts[1] || '';
      if (amount > 0 && desc) {
        results.push({ date, amount, desc, category });
      }
    }
    setParsed(results);
  };

  const handleAdd = () => {
    if (parsed.length === 0 || !onBulkAdd) return;
    onBulkAdd(parsed);
    setText('');
    setParsed([]);
    setShow(false);
  };

  return (
    <div className="card">
      <div className="collapsible" onClick={() => setShow(!show)}>
        <div className="collapsible-left">
          <Zap size={18} />
          <h3>빠른 다건 입력</h3>
        </div>
        <ChevronRight size={18} style={{ transform: show ? 'rotate(90deg)' : 'none', transition: '0.2s' }} />
      </div>
      {show && (
        <div className="bulk-input-body">
          <p className="bulk-hint">한 줄에 하나씩 입력하세요. 과거 소비 내역을 빠르게 등록할 수 있습니다.</p>
          <div className="bulk-format">
            <code>날짜 금액 내용 카테고리</code>
            <span className="bulk-example">예: 1/15 15000 점심식사 식비</span>
            <span className="bulk-example">예: 2/3 3500 커피 식비</span>
            <span className="bulk-example">예: 45000 마트장보기</span>
          </div>
          <textarea
            className="bulk-textarea"
            rows={8}
            placeholder={"1/15 15000 점심식사 식비\n1/15 3500 커피 식비\n1/20 45000 마트장보기 생활\n2/1 29000 Gemini 생활"}
            value={text}
            onChange={e => { setText(e.target.value); parseText(e.target.value); }}
          />
          {parsed.length > 0 && (
            <div className="bulk-preview">
              <span className="bulk-count">{parsed.length}건 인식됨</span>
              <div className="bulk-list">
                {parsed.slice(0, 5).map((p, i) => (
                  <div key={i} className="bulk-item">
                    <span>{p.date || '오늘'}</span>
                    <span>{p.desc}</span>
                    <span className="bulk-item-amount">{p.amount.toLocaleString()}원</span>
                    <span className="bulk-item-cat">{p.category || '기타'}</span>
                  </div>
                ))}
                {parsed.length > 5 && <span className="bulk-more">... 외 {parsed.length - 5}건</span>}
              </div>
              <button className="btn-primary" onClick={handleAdd}>
                <Zap size={16} /> {parsed.length}건 일괄 등록
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
