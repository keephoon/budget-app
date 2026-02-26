import { useState, useEffect, useCallback } from 'react';
import { db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getCurrentPeriod } from '../utils/businessMonth';
import { DEFAULT_BUDGET, DEFAULT_CATEGORY_BUDGETS } from '../utils/constants';

export function useBudget(userId) {
  const [budget, setBudget] = useState(null);
  const [recurring, setRecurring] = useState([]);
  const [loading, setLoading] = useState(false);

  const { monthStr } = getCurrentPeriod();

  const loadBudget = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const budgetRef = doc(db, `users/${userId}/budgets`, monthStr);
      const snap = await getDoc(budgetRef);

      if (snap.exists()) {
        setBudget({ id: snap.id, ...snap.data() });
      } else {
        // 기본 예산 생성
        const defaultBudget = {
          month: monthStr,
          totalBudget: DEFAULT_BUDGET,
          categoryBudgets: { ...DEFAULT_CATEGORY_BUDGETS },
          rolloverEnabled: false,
          rolloverAmount: 0,
        };
        await setDoc(budgetRef, defaultBudget);
        setBudget({ id: monthStr, ...defaultBudget });
      }
    } catch (error) {
      console.error('Failed to load budget:', error);
      // 기본값 사용
      setBudget({
        id: monthStr,
        month: monthStr,
        totalBudget: DEFAULT_BUDGET,
        categoryBudgets: { ...DEFAULT_CATEGORY_BUDGETS },
        rolloverEnabled: false,
        rolloverAmount: 0,
      });
    } finally {
      setLoading(false);
    }
  }, [userId, monthStr]);

  const loadRecurring = useCallback(async () => {
    if (!userId) return;
    try {
      const recurRef = doc(db, `users/${userId}/settings`, 'recurring');
      const snap = await getDoc(recurRef);
      if (snap.exists()) {
        setRecurring(snap.data().items || []);
      }
    } catch (error) {
      console.error('Failed to load recurring:', error);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      loadBudget();
      loadRecurring();
    }
  }, [userId, loadBudget, loadRecurring]);

  // 총 예산 업데이트
  const updateTotalBudget = async (newTotal) => {
    if (!userId) return;
    const budgetRef = doc(db, `users/${userId}/budgets`, monthStr);
    await setDoc(budgetRef, { totalBudget: newTotal }, { merge: true });
    setBudget(prev => ({ ...prev, totalBudget: newTotal }));
  };

  // 카테고리별 예산 업데이트
  const updateCategoryBudget = async (category, amount) => {
    if (!userId) return;
    const budgetRef = doc(db, `users/${userId}/budgets`, monthStr);
    const newCategoryBudgets = {
      ...(budget?.categoryBudgets || DEFAULT_CATEGORY_BUDGETS),
      [category]: amount,
    };
    await setDoc(budgetRef, { categoryBudgets: newCategoryBudgets }, { merge: true });
    setBudget(prev => ({
      ...prev,
      categoryBudgets: newCategoryBudgets,
    }));
  };

  // 이월 설정
  const updateRollover = async (enabled, amount = 0) => {
    if (!userId) return;
    const budgetRef = doc(db, `users/${userId}/budgets`, monthStr);
    await setDoc(budgetRef, { rolloverEnabled: enabled, rolloverAmount: amount }, { merge: true });
    setBudget(prev => ({ ...prev, rolloverEnabled: enabled, rolloverAmount: amount }));
  };

  // 고정지출 목록 업데이트
  const updateRecurring = async (items) => {
    if (!userId) return;
    const recurRef = doc(db, `users/${userId}/settings`, 'recurring');
    await setDoc(recurRef, { items });
    setRecurring(items);
  };

  // 고정지출 추가
  const addRecurring = async (item) => {
    const newItems = [...recurring, { ...item, id: Date.now().toString() }];
    await updateRecurring(newItems);
  };

  // 고정지출 삭제
  const removeRecurring = async (itemId) => {
    const newItems = recurring.filter(r => r.id !== itemId);
    await updateRecurring(newItems);
  };

  // 고정지출 수정
  const editRecurring = async (itemId, updates) => {
    const newItems = recurring.map(r => r.id === itemId ? { ...r, ...updates } : r);
    await updateRecurring(newItems);
  };

  // 고정지출 합계
  const totalRecurring = recurring.reduce((sum, r) => sum + (r.amount || 0), 0);

  // 실제 변동 예산 = 총 예산 - 고정지출 + 이월
  const variableBudget = (budget?.totalBudget || DEFAULT_BUDGET) - totalRecurring + (budget?.rolloverAmount || 0);

  return {
    budget,
    recurring,
    loading,
    loadBudget,
    updateTotalBudget,
    updateCategoryBudget,
    updateRollover,
    addRecurring,
    removeRecurring,
    editRecurring,
    totalRecurring,
    variableBudget,
  };
}
