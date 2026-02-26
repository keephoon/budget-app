/**
 * Google Sheets 동기화 (GAS doPost API)
 */

const SYNC_URL_KEY = 'gasWebAppUrl';

// GAS URL 저장
export function setGasUrl(url) {
  localStorage.setItem(SYNC_URL_KEY, url);
}

// GAS URL 가져오기
export function getGasUrl() {
  return localStorage.getItem(SYNC_URL_KEY) || '';
}

// GAS URL 유효성 검사
export function isGasConfigured() {
  const url = getGasUrl();
  return url && url.startsWith('https://script.google.com/');
}

// 트랜잭션을 GAS로 전송
export async function syncToSheet(transaction) {
  const url = getGasUrl();
  if (!url) return { success: false, error: 'GAS URL not configured' };

  try {
    const payload = {
      action: 'addTransaction',
      data: {
        date: transaction.date instanceof Date
          ? transaction.date.toISOString().split('T')[0]
          : transaction.date,
        amount: transaction.amount,
        desc: transaction.desc,
        category: transaction.category,
        paymentMethod: transaction.accountName || '체크카드',
        businessMonth: transaction.businessMonth,
        businessWeek: transaction.businessWeek,
        type: transaction.type,
        excludeFromBudget: transaction.excludeFromBudget || false,
        tags: transaction.tags || [],
        groupPayment: transaction.groupPayment || null,
        installment: transaction.installment || null,
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    return { success: true };
  } catch (error) {
    console.error('Sheet sync failed:', error);
    return { success: false, error: error.message };
  }
}

// 여러 트랜잭션 일괄 동기화
export async function syncBatchToSheet(transactions) {
  const url = getGasUrl();
  if (!url) return { success: false, error: 'GAS URL not configured' };

  try {
    const payload = {
      action: 'batchSync',
      data: transactions.map(t => ({
        date: t.date instanceof Date ? t.date.toISOString().split('T')[0] : t.date,
        amount: t.amount,
        desc: t.desc,
        category: t.category,
        paymentMethod: t.accountName || '체크카드',
        businessMonth: t.businessMonth,
        businessWeek: t.businessWeek,
      }))
    };

    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 트랜잭션 삭제를 GAS에 알림
export async function syncDeleteToSheet(transaction) {
  const url = getGasUrl();
  if (!url) return { success: false, error: 'GAS URL not configured' };

  try {
    const payload = {
      action: 'deleteTransaction',
      data: {
        date: transaction.date instanceof Date
          ? transaction.date.toISOString().split('T')[0]
          : transaction.date,
        amount: transaction.amount,
        desc: transaction.desc,
      }
    };

    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}
