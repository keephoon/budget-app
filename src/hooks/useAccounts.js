import { useState, useEffect, useCallback } from 'react';
import { db } from '../firebase';
import { collection, addDoc, getDocs, updateDoc, deleteDoc, doc, query, orderBy } from 'firebase/firestore';
import { DEFAULT_ACCOUNTS } from '../utils/constants';

export function useAccounts(userId) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(false);

  const colPath = userId ? `users/${userId}/accounts` : null;

  const loadAccounts = useCallback(async () => {
    if (!colPath) return;
    setLoading(true);
    try {
      const q = query(collection(db, colPath), orderBy('order'));
      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        // 기본 계좌 생성
        await initializeDefaultAccounts();
        return;
      }
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setAccounts(data);
    } catch (error) {
      console.error('Failed to load accounts:', error);
      // Firestore 인덱스가 없으면 order 없이 로드
      try {
        const q = query(collection(db, colPath));
        const snapshot = await getDocs(q);
        if (snapshot.empty) {
          await initializeDefaultAccounts();
          return;
        }
        const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        data.sort((a, b) => (a.order || 0) - (b.order || 0));
        setAccounts(data);
      } catch (err2) {
        console.error('Fallback load failed:', err2);
      }
    } finally {
      setLoading(false);
    }
  }, [colPath]);

  const initializeDefaultAccounts = async () => {
    if (!colPath) return;
    const created = [];
    for (let i = 0; i < DEFAULT_ACCOUNTS.length; i++) {
      const acc = DEFAULT_ACCOUNTS[i];
      const docRef = await addDoc(collection(db, colPath), {
        ...acc,
        balance: 0,
        order: i,
      });
      created.push({ id: docRef.id, ...acc, balance: 0, order: i });
    }
    setAccounts(created);
  };

  useEffect(() => {
    if (userId) {
      loadAccounts();
    }
  }, [userId, loadAccounts]);

  const addAccount = async (accountData) => {
    if (!colPath) return;
    const newOrder = accounts.length;
    const docRef = await addDoc(collection(db, colPath), {
      ...accountData,
      balance: accountData.balance || 0,
      order: newOrder,
    });
    await loadAccounts();
    return docRef.id;
  };

  const updateAccount = async (id, data) => {
    if (!colPath) return;
    await updateDoc(doc(db, colPath, id), data);
    await loadAccounts();
  };

  const deleteAccount = async (id) => {
    if (!colPath) return;
    await deleteDoc(doc(db, colPath, id));
    await loadAccounts();
  };

  const updateBalance = async (id, newBalance) => {
    if (!colPath) return;
    await updateDoc(doc(db, colPath, id), { balance: newBalance });
    await loadAccounts();
  };

  // 계좌 이름으로 찾기
  const getAccountByName = (name) => {
    return accounts.find(a => a.name === name);
  };

  // 계좌 ID로 찾기
  const getAccountById = (id) => {
    return accounts.find(a => a.id === id || a.id === id);
  };

  // 자산에 포함되는 계좌만 필터
  const assetAccounts = accounts.filter(a => a.includeInAssets !== false);

  // 계좌 유형별 그룹핑
  const groupedAccounts = {
    checking: accounts.filter(a => a.type === 'checking'),
    savings: accounts.filter(a => a.type === 'savings'),
    credit_card: accounts.filter(a => a.type === 'credit_card'),
    investment: accounts.filter(a => a.type === 'investment'),
    cash: accounts.filter(a => a.type === 'cash'),
    welfare: accounts.filter(a => a.type === 'welfare'),
  };

  return {
    accounts,
    loading,
    loadAccounts,
    addAccount,
    updateAccount,
    deleteAccount,
    updateBalance,
    getAccountByName,
    getAccountById,
    assetAccounts,
    groupedAccounts,
  };
}
