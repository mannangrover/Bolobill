import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, XCircle, Info } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { m, EASE } from '../lib/motion';

const ToastContext = createContext(() => {});

const TONES = {
  neutral: { icon: Info, iconClass: 'text-ink-3' },
  success: { icon: CheckCircle2, iconClass: 'text-good' },
  error: { icon: XCircle, iconClass: 'text-bad' },
};

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);
  const idRef = useRef(0);

  const showToast = useCallback((message, { tone = 'neutral', duration = 3500 } = {}) => {
    idRef.current += 1;
    setToast({ id: idRef.current, message, tone });
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(null), duration);
  }, []);

  const tone = TONES[toast?.tone] || TONES.neutral;
  const Icon = tone.icon;

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {/* Always mounted so screen readers announce updates as they arrive. */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-[90] flex justify-center px-4"
      >
        <AnimatePresence>
          {toast && (
            <m.div
              key={toast.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="pointer-events-auto flex max-w-[90vw] items-center gap-2 rounded-md border border-line bg-surface px-4 py-2.5 text-sm text-ink shadow-overlay"
            >
              <Icon aria-hidden="true" className={`h-4 w-4 flex-none ${tone.iconClass}`} />
              <span className="min-w-0 break-words">{toast.message}</span>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
