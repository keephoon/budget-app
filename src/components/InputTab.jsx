import { useState, useEffect } from 'react';
import { UtensilsCrossed, Car, ShoppingBag, Film, Home, MoreHorizontal, Users, ArrowRightLeft, CreditCard, Tag, X } from 'lucide-react';
import { DEFAULT_CATEGORIES, INPUT_MODES, TRANSFER_TYPES } from '../utils/constants';
import { formatMoney } from '../utils/formatters';

const CATEGORY_ICONS = {
  '식비': UtensilsCrossed,
  '교통': Car,
  '쇼핑': ShoppingBag,
  '문화': Film,
  '생활': Home,
  '기타': MoreHorizontal,
};

export default function InputTab({
  accounts,
  onSubmit,
  editTransaction,
  onCancel,
}) {
  const [mode, setMode] = useState('normal');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState('식비');
  const [accountId, setAccountId] = useState('check');
  const [inputType, setInputType] = useState('expense');
  const [excludeFromBudget, setExcludeFromBudget] = useState(false);
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 대납 모드
  const [groupTotal, setGroupTotal] = useState('');
  const [groupCount, setGroupCount] = useState(4);
  const groupMyShare = groupTotal ? Math.round(Number(groupTotal) / groupCount) : 0;

  // 할부 모드
  const [installmentMonths, setInstallmentMonths] = useState(3);

  // 이체 모드
  const [transferType, setTransferType] = useState('savings');
  const [fromAccountId, setFromAccountId] = useState('check');
  const [toAccountId, setToAccountId] = useState('');

  // 수정 모드일 때 데이터 채우기
  useEffect(() => {
    if (editTransaction) {
      const t = editTransaction;
      setDate(t.date instanceof Date ? t.date.toISOString().split('T')[0] : t.date);
      setAmount(String(Math.abs(t.amount)));
      setDesc(t.desc);
      setCategory(t.category);
      setAccountId(t.accountId || 'check');
      setInputType(t.amount < 0 ? 'income' : 'expense');
      setExcludeFromBudget(t.excludeFromBudget || false);
      setTags(t.tags || []);
      if (t.groupPayment) {
        setMode('group');
        setGroupTotal(String(t.groupPayment.total));
        setGroupCount(Math.round(t.groupPayment.total / t.groupPayment.myShare));
      }
      if (t.installment) {
        setMode('installment');
        setInstallmentMonths(t.installment.months);
      }
      if (t.transferType) {
        setMode('transfer');
        setTransferType(t.transferType);
      }
    }
  }, [editTransaction]);

  const resetForm = () => {
    setMode('normal');
    setDate(new Date().toISOString().split('T')[0]);
    setAmount('');
    setDesc('');
    setCategory('식비');
    setAccountId('check');
    setInputType('expense');
    setExcludeFromBudget(false);
    setTags([]);
    setTagInput('');
    setGroupTotal('');
    setGroupCount(4);
    setInstallmentMonths(3);
    setTransferType('savings');
    setFromAccountId('check');
    setToAccountId('');
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);

    try {
      const account = accounts.find(a => a.id === accountId) || accounts[0];
      const txData = {
        date,
        amount: mode === 'group' ? Number(groupTotal) : Number(amount),
        desc,
        category,
        accountId,
        accountName: account?.name || '체크카드',
        type: inputType,
        excludeFromBudget: excludeFromBudget || accountId === 'book',
        tags,
      };

      if (mode === 'group') {
        txData.groupPayment = {
          total: Number(groupTotal),
          myShare: groupMyShare,
          settled: false,
        };
      }

      if (mode === 'installment') {
        const monthlyAmount = Math.round(Number(amount) / installmentMonths);
        txData.amount = monthlyAmount;
        txData.installment = {
          totalAmount: Number(amount),
          months: installmentMonths,
          currentMonth: 1,
        };
        txData.tags = [...tags, '할부'];
      }

      if (mode === 'transfer') {
        txData.type = 'transfer';
        txData.transferType = transferType;
        txData.fromAccountId = fromAccountId;
        txData.toAccountId = toAccountId;
        txData.excludeFromBudget = true;
      }

      await onSubmit(txData, editTransaction?.id);
      resetForm();
    } catch (error) {
      alert('저장 실패: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const addTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const removeTag = (tag) => {
    setTags(tags.filter(t => t !== tag));
  };

  const addQuickAmount = (val) => {
    if (mode === 'group') {
      setGroupTotal(String((Number(groupTotal) || 0) + val));
    } else {
      setAmount(String((Number(amount) || 0) + val));
    }
  };

  return (
    <div className="input-tab">
      {/* 모드 선택 */}
      <div className="mode-selector">
        {INPUT_MODES.map(m => (
          <button
            key={m.id}
            className={`mode-btn ${mode === m.id ? 'active' : ''}`}
            onClick={() => setMode(m.id)}
          >
            {m.id === 'group' && <Users size={14} />}
            {m.id === 'transfer' && <ArrowRightLeft size={14} />}
            {m.id === 'installment' && <CreditCard size={14} />}
            {m.name}
          </button>
        ))}
      </div>

      {/* 금액 입력 */}
      <div className="amount-section">
        {mode === 'group' ? (
          <>
            <label className="amount-label">총 결제 금액</label>
            <input
              type="number"
              className="amount-input-large"
              placeholder="0"
              value={groupTotal}
              onChange={e => setGroupTotal(e.target.value)}
              inputMode="numeric"
            />
            <div className="group-info">
              <div className="group-count-selector">
                <label>참여 인원</label>
                <div className="count-buttons">
                  {[2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      className={`count-btn ${groupCount === n ? 'active' : ''}`}
                      onClick={() => setGroupCount(n)}
                    >{n}명</button>
                  ))}
                  <input
                    type="number"
                    className="count-custom"
                    placeholder="직접"
                    min="2"
                    value={groupCount > 5 ? groupCount : ''}
                    onChange={e => setGroupCount(Number(e.target.value) || 2)}
                  />
                </div>
              </div>
              <div className="group-summary">
                <div className="group-summary-item">
                  <span>내 몫</span>
                  <span className="group-amount">{formatMoney(groupMyShare)}원</span>
                </div>
                <div className="group-summary-item">
                  <span>정산 대기</span>
                  <span className="group-amount pending">
                    {formatMoney(Number(groupTotal) - groupMyShare)}원
                  </span>
                </div>
              </div>
            </div>
          </>
        ) : mode === 'installment' ? (
          <>
            <label className="amount-label">총 결제 금액</label>
            <input
              type="number"
              className="amount-input-large"
              placeholder="0"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              inputMode="numeric"
            />
            <div className="installment-info">
              <label>할부 개월</label>
              <div className="count-buttons">
                {[2, 3, 6, 10, 12].map(n => (
                  <button
                    key={n}
                    className={`count-btn ${installmentMonths === n ? 'active' : ''}`}
                    onClick={() => setInstallmentMonths(n)}
                  >{n}개월</button>
                ))}
              </div>
              <div className="installment-summary">
                <span>월 {formatMoney(Math.round(Number(amount || 0) / installmentMonths))}원</span>
                <span className="installment-note"> x {installmentMonths}개월</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <input
              type="number"
              className="amount-input-large"
              placeholder="0"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              inputMode="numeric"
            />
            <span className="amount-unit">원</span>
          </>
        )}
      </div>

      {/* 빠른 금액 버튼 */}
      <div className="quick-amounts">
        {[1000, 5000, 10000, 50000].map(val => (
          <button key={val} className="quick-btn" onClick={() => addQuickAmount(val)}>
            +{val >= 10000 ? `${val / 10000}만` : `${val / 1000}천`}
          </button>
        ))}
        <button className="quick-btn clear-btn" onClick={() => {
          if (mode === 'group') setGroupTotal(''); else setAmount('');
        }}>C</button>
      </div>

      {/* 날짜 + 계좌 */}
      <div className="input-row">
        <input type="date" className="input-field" value={date} onChange={e => setDate(e.target.value)} />
        {mode === 'transfer' ? (
          <div className="transfer-accounts">
            <select className="input-field" value={fromAccountId} onChange={e => setFromAccountId(e.target.value)}>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <ArrowRightLeft size={16} className="transfer-arrow" />
            <select className="input-field" value={toAccountId} onChange={e => setToAccountId(e.target.value)}>
              <option value="">도착 계좌</option>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        ) : (
          <select className="input-field account-select" value={accountId} onChange={e => setAccountId(e.target.value)}>
            {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        )}
      </div>

      {/* 지출/수입 토글 (이체 모드가 아닐 때) */}
      {mode !== 'transfer' && (
        <div className="type-toggle">
          <button
            className={`toggle-btn ${inputType === 'expense' ? 'active expense' : ''}`}
            onClick={() => setInputType('expense')}
          >지출</button>
          <button
            className={`toggle-btn ${inputType === 'income' ? 'active income' : ''}`}
            onClick={() => setInputType('income')}
          >수입/정산</button>
        </div>
      )}

      {/* 이체 유형 (이체 모드일 때) */}
      {mode === 'transfer' && (
        <div className="transfer-types">
          {TRANSFER_TYPES.map(tt => (
            <button
              key={tt.id}
              className={`transfer-type-btn ${transferType === tt.id ? 'active' : ''}`}
              onClick={() => setTransferType(tt.id)}
            >
              {tt.name}
            </button>
          ))}
        </div>
      )}

      {/* 카테고리 아이콘 그리드 */}
      {mode !== 'transfer' && (
        <div className="category-grid">
          {DEFAULT_CATEGORIES.map(cat => {
            const Icon = CATEGORY_ICONS[cat.name] || MoreHorizontal;
            return (
              <button
                key={cat.id}
                className={`cat-btn ${category === cat.name ? 'active' : ''}`}
                onClick={() => setCategory(cat.name)}
                style={{ '--cat-color': cat.color }}
              >
                <div className="cat-icon-circle">
                  <Icon size={18} />
                </div>
                <span className="cat-name">{cat.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 내용 입력 */}
      <input
        type="text"
        className="input-field desc-input"
        placeholder="내용을 입력하세요"
        value={desc}
        onChange={e => setDesc(e.target.value)}
      />

      {/* 태그 & 예산 제외 */}
      <div className="extra-options">
        <label className="exclude-toggle">
          <input
            type="checkbox"
            checked={excludeFromBudget}
            onChange={e => setExcludeFromBudget(e.target.checked)}
          />
          <span className="toggle-slider" />
          <span>예산 제외</span>
        </label>

        <div className="tag-section">
          <div className="tag-input-row">
            <Tag size={14} />
            <input
              type="text"
              className="tag-input"
              placeholder="태그 추가"
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
            />
            {tagInput && <button className="tag-add-btn" onClick={addTag}>+</button>}
          </div>
          {tags.length > 0 && (
            <div className="tag-list">
              {tags.map(tag => (
                <span key={tag} className="tag-chip">
                  {tag}
                  <button onClick={() => removeTag(tag)}><X size={12} /></button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 제출 버튼 */}
      <button
        className={`submit-btn ${submitting ? 'submitting' : ''}`}
        onClick={handleSubmit}
        disabled={submitting || (!amount && !groupTotal) || !desc}
      >
        {submitting ? '저장 중...' : editTransaction ? '수정하기' : '기록하기'}
      </button>

      {editTransaction && (
        <button className="cancel-btn" onClick={() => { resetForm(); onCancel(); }}>
          취소
        </button>
      )}
    </div>
  );
}
