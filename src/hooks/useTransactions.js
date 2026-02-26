import { useState, useEffect, useCallback } from 'react';
import { db } from '../firebase';
import { collection, addDoc, getDocs, updateDoc, deleteDoc, doc, query, where, orderBy, Timestamp } from 'firebase/firestore';
import { getBusinessMonthStr, getBusinessWeek, getCurrentPeriod } from '../utils/businessMonth';
import { syncToSheet, syncDeleteToSheet, isGasConfigured } from '../utils/sheetSync';

export function useTransactions(userId) {
  const [transactions, setTransactions] = useState([]);
  const [allTransactions, setAllTransactions] = useState([]);
  const [loading, setLoading] = useState(false);

  const colPath = userId ? `users/${userId}/transactions` : null;

  // 현재 사업월 트랜잭션 로드
  const loadTransactions = useCallback(async () => {
    if (!colPath) return;
    setLoading(true);
    try {
      const { start, end } = getCurrentPeriod();
      const q = query(
        collection(db, colPath),
        where('date', '>=', Timestamp.fromDate(start)),
        where('date', '<=', Timestamp.fromDate(end)),
        orderBy('date', 'desc')
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data(),
        date: d.data().date.toDate(),
      }));
      setTransactions(data);
    } catch (error) {
      console.error('Failed to load transactions:', error);
    } finally {
      setLoading(false);
    }
  }, [colPath]);

  // 전체 트랜잭션 로드 (자산 추이 등)
  const loadAllTransactions = useCallback(async () => {
    if (!colPath) return;
    try {
      const q = query(collection(db, colPath), orderBy('date', 'desc'));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data(),
        date: d.data().date.toDate(),
      }));
      setAllTransactions(data);
    } catch (error) {
      console.error('Failed to load all transactions:', error);
    }
  }, [colPath]);

  useEffect(() => {
    if (userId) {
      loadTransactions();
    }
  }, [userId, loadTransactions]);

  // 트랜잭션 추가
  const addTransaction = async (txData) => {
    if (!colPath) return;
    const dateObj = new Date(txData.date);
    const finalAmount = txData.type === 'income'
      ? -Math.abs(Number(txData.amount))
      : Math.abs(Number(txData.amount));

    const record = {
      date: Timestamp.fromDate(dateObj),
      amount: finalAmount,
      desc: txData.desc,
      category: txData.category,
      accountId: txData.accountId || 'check',
      accountName: txData.accountName || '체크카드',
      type: txData.type || 'expense',
      excludeFromBudget: txData.excludeFromBudget || false,
      tags: txData.tags || [],
      businessMonth: getBusinessMonthStr(dateObj),
      businessWeek: getBusinessWeek(dateObj),
      sheetSynced: false,
      createdAt: Timestamp.now(),
    };

    // 대납 정보
    if (txData.groupPayment) {
      record.groupPayment = txData.groupPayment;
    }

    // 할부 정보
    if (txData.installment) {
      record.installment = txData.installment;
    }

    // 이체 정보
    if (txData.transferType) {
      record.transferType = txData.transferType;
      record.fromAccountId = txData.fromAccountId;
      record.toAccountId = txData.toAccountId;
    }

    // 연결된 트랜잭션 ID
    if (txData.linkedIds) {
      record.linkedIds = txData.linkedIds;
    }

    try {
      const docRef = await addDoc(collection(db, colPath), record);

      // 할부인 경우 나머지 월 자동 생성
      if (txData.installment && txData.installment.currentMonth === 1) {
        await createInstallmentPayments(txData, docRef.id);
      }

      // Google Sheets 동기화
      if (isGasConfigured()) {
        const syncResult = await syncToSheet({ ...record, date: dateObj });
        if (syncResult.success) {
          await updateDoc(doc(db, colPath, docRef.id), { sheetSynced: true });
        }
      }

      await loadTransactions();
      return docRef.id;
    } catch (error) {
      console.error('Failed to add transaction:', error);
      throw error;
    }
  };

  // 할부 자동 생성
  const createInstallmentPayments = async (txData, firstId) => {
    const { totalAmount, months } = txData.installment;
    const monthlyAmount = Math.round(totalAmount / months);
    const baseDate = new Date(txData.date);
    const groupId = firstId;

    for (let i = 2; i <= months; i++) {
      const payDate = new Date(baseDate);
      payDate.setMonth(payDate.getMonth() + (i - 1));

      const record = {
        date: Timestamp.fromDate(payDate),
        amount: monthlyAmount,
        desc: `${txData.desc} (${i}/${months})`,
        category: txData.category,
        accountId: txData.accountId || 'check',
        accountName: txData.accountName || '체크카드',
        type: 'installment_payment',
        excludeFromBudget: txData.excludeFromBudget || false,
        tags: [...(txData.tags || []), '할부'],
        businessMonth: getBusinessMonthStr(payDate),
        businessWeek: getBusinessWeek(payDate),
        installment: {
          totalAmount,
          months,
          currentMonth: i,
          installmentGroupId: groupId,
        },
        sheetSynced: false,
        createdAt: Timestamp.now(),
      };

      await addDoc(collection(db, colPath), record);
    }

    // 첫 번째 트랜잭션에 할부 그룹 ID 업데이트
    await updateDoc(doc(db, colPath, firstId), {
      'installment.installmentGroupId': groupId,
      desc: `${txData.desc} (1/${months})`,
    });
  };

  // 트랜잭션 수정
  const updateTransaction = async (id, txData) => {
    if (!colPath) return;
    const dateObj = new Date(txData.date);
    const finalAmount = txData.type === 'income'
      ? -Math.abs(Number(txData.amount))
      : Math.abs(Number(txData.amount));

    const updates = {
      date: Timestamp.fromDate(dateObj),
      amount: finalAmount,
      desc: txData.desc,
      category: txData.category,
      accountId: txData.accountId || 'check',
      accountName: txData.accountName || '체크카드',
      type: txData.type || 'expense',
      excludeFromBudget: txData.excludeFromBudget || false,
      tags: txData.tags || [],
      businessMonth: getBusinessMonthStr(dateObj),
      businessWeek: getBusinessWeek(dateObj),
    };

    if (txData.groupPayment) {
      updates.groupPayment = txData.groupPayment;
    }

    try {
      await updateDoc(doc(db, colPath, id), updates);
      await loadTransactions();
    } catch (error) {
      console.error('Failed to update transaction:', error);
      throw error;
    }
  };

  // 트랜잭션 삭제
  const deleteTransaction = async (id) => {
    if (!colPath) return;
    try {
      const tx = transactions.find(t => t.id === id);
      await deleteDoc(doc(db, colPath, id));

      // Sheets에서도 삭제 동기화
      if (tx && isGasConfigured()) {
        await syncDeleteToSheet(tx);
      }

      await loadTransactions();
    } catch (error) {
      console.error('Failed to delete transaction:', error);
      throw error;
    }
  };

  // 대납 정산 처리
  const settleGroupPayment = async (originalId, settlementData) => {
    if (!colPath) return;
    // 정산 수입 트랜잭션 생성
    const settlementId = await addTransaction({
      ...settlementData,
      type: 'income',
      tags: [...(settlementData.tags || []), '정산'],
      linkedIds: [originalId],
    });

    // 원래 트랜잭션에 정산 완료 표시
    const original = transactions.find(t => t.id === originalId);
    if (original) {
      const existingLinked = original.linkedIds || [];
      await updateDoc(doc(db, colPath, originalId), {
        linkedIds: [...existingLinked, settlementId],
        'groupPayment.settled': true,
      });
    }

    await loadTransactions();
  };

  return {
    transactions,
    allTransactions,
    loading,
    loadTransactions,
    loadAllTransactions,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    settleGroupPayment,
  };
}
