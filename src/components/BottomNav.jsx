import { Home, BarChart3, Plus, Wallet, Settings } from 'lucide-react';

const tabs = [
  { id: 'home', label: '홈', Icon: Home },
  { id: 'stats', label: '통계', Icon: BarChart3 },
  { id: 'input', label: '입력', Icon: Plus, isFab: true },
  { id: 'assets', label: '자산', Icon: Wallet },
  { id: 'settings', label: '설정', Icon: Settings },
];

export default function BottomNav({ currentTab, onTabChange }) {
  return (
    <nav className="bottom-nav">
      {tabs.map(({ id, label, Icon, isFab }) => (
        <button
          key={id}
          className={`nav-item ${currentTab === id ? 'active' : ''} ${isFab ? 'fab-item' : ''}`}
          onClick={() => onTabChange(id)}
        >
          {isFab ? (
            <div className="fab-button">
              <Icon size={24} strokeWidth={2.5} />
            </div>
          ) : (
            <>
              <Icon size={20} strokeWidth={currentTab === id ? 2.5 : 1.5} />
              <span className="nav-label">{label}</span>
            </>
          )}
        </button>
      ))}
    </nav>
  );
}
