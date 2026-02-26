// 기본 카테고리 목록 (아이콘은 Lucide 아이콘명)
export const DEFAULT_CATEGORIES = [
  { id: 'food', name: '식비', icon: 'UtensilsCrossed', color: '#FF6B6B' },
  { id: 'transport', name: '교통', icon: 'Car', color: '#4ECDC4' },
  { id: 'shopping', name: '쇼핑', icon: 'ShoppingBag', color: '#45B7D1' },
  { id: 'culture', name: '문화', icon: 'Film', color: '#FFA07A' },
  { id: 'living', name: '생활', icon: 'Home', color: '#98D8C8' },
  { id: 'etc', name: '기타', icon: 'MoreHorizontal', color: '#ADB5BD' },
];

// 카테고리명 → 객체 매핑
export const CATEGORY_MAP = Object.fromEntries(
  DEFAULT_CATEGORIES.map(c => [c.name, c])
);

// 기본 계좌 목록
export const DEFAULT_ACCOUNTS = [
  { id: 'check', name: '체크카드', type: 'checking', icon: 'CreditCard', color: '#495057', includeInAssets: false },
  { id: 'credit', name: '신용카드', type: 'credit_card', icon: 'CreditCard', color: '#FF6B6B', includeInAssets: true },
  { id: 'transfer', name: '이체', type: 'checking', icon: 'ArrowRightLeft', color: '#339AF0', includeInAssets: false },
  { id: 'book', name: '독서비', type: 'welfare', icon: 'BookOpen', color: '#51CF66', includeInAssets: false },
];

// 입력 모드
export const INPUT_MODES = [
  { id: 'normal', name: '일반' },
  { id: 'group', name: '대납' },
  { id: 'transfer', name: '이체' },
  { id: 'installment', name: '할부' },
];

// 이체 유형
export const TRANSFER_TYPES = [
  { id: 'savings', name: '저축', desc: '적금/저축 이체' },
  { id: 'bill', name: '공과금', desc: '월세/공과금/고정비' },
  { id: 'person', name: '송금', desc: '개인 간 송금' },
  { id: 'investment', name: '투자', desc: '주식/채권/코인' },
];

// 기본 예산
export const DEFAULT_BUDGET = 500000;

// 기본 카테고리별 예산
export const DEFAULT_CATEGORY_BUDGETS = {
  '식비': 200000,
  '교통': 50000,
  '쇼핑': 100000,
  '문화': 50000,
  '생활': 70000,
  '기타': 30000,
};

// CSV 카테고리 자동 매핑
export const CSV_CATEGORY_MAP = {
  '커피': '식비', '카페': '식비', '식사': '식비', '외식': '식비', '음료': '식비', '술': '식비',
  '택시': '교통', '버스': '교통', '지하철': '교통', '주유': '교통',
  '쇼핑': '쇼핑', '의류': '쇼핑',
  '영화': '문화', '도서': '문화', '취미': '문화',
  '생활용품': '생활', '마트': '생활', '의료': '생활', '통신': '생활',
};
