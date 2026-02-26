import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function BottomSheet({ isOpen, onClose, title, children }) {
  const sheetRef = useRef(null);
  const backdropRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="bottom-sheet-overlay" ref={backdropRef} onClick={(e) => {
      if (e.target === backdropRef.current) onClose();
    }}>
      <div className="bottom-sheet" ref={sheetRef}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h3 className="sheet-title">{title}</h3>
          <button className="sheet-close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className="sheet-content">
          {children}
        </div>
      </div>
    </div>
  );
}
