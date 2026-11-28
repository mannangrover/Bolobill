import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, CreditCard, Repeat, CheckCircle2, History, User, Play, SunMoon, LogOut } from 'lucide-react';
import { apiFetch } from '../api';
import { invalidate } from '../lib/useQuery';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import Dialog from './ui/Dialog';

// Ctrl/⌘+K from anywhere in the app: jump to a page or run an action.

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { toggleTheme } = useTheme();
  const showToast = useToast();
  const [q, setQ] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);

  const commands = useMemo(
    () => [
      { icon: LayoutDashboard, label: 'Go to Dashboard', run: () => navigate('/') },
      { icon: CreditCard, label: 'Pay a bill', hint: 'Go to Pay a Bill', run: () => navigate('/pay') },
      { icon: Repeat, label: 'Recurring bills', run: () => navigate('/recurring') },
      { icon: CheckCircle2, label: 'Approvals', run: () => navigate('/approvals') },
      { icon: History, label: 'History', run: () => navigate('/history') },
      { icon: User, label: 'Profile', run: () => navigate('/profile') },
      {
        icon: Play,
        label: 'Run due recurring bills now',
        hint: 'Action',
        run: async () => {
          const r = await apiFetch('/recurring/run-due', { method: 'POST' });
          ['/recurring', '/bills', '/accounts', '/approvals'].forEach(invalidate);
          showToast(r.generated ? `Generated ${r.generated} bill(s).` : 'Nothing due right now.', { tone: 'success' });
        },
      },
      { icon: SunMoon, label: 'Toggle light / dark mode', hint: 'Action', run: toggleTheme },
      { icon: LogOut, label: 'Log out', hint: 'Action', run: logout },
    ],
    [navigate, toggleTheme, logout, showToast]
  );

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? commands.filter((c) => c.label.toLowerCase().includes(s)) : commands;
  }, [q, commands]);

  // State resets by remount: AppShell keys this component on `open`.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  async function run(cmd) {
    onClose();
    try {
      await cmd.run();
    } catch (err) {
      showToast(`Couldn't complete that: ${err.message || err}`, { tone: 'error' });
    }
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === 'Enter' && matches[cursor]) {
      e.preventDefault();
      run(matches[cursor]);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Command palette" description="Type to filter. ↑↓ to move, Enter to run.">
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded="true"
        aria-controls="palette-list"
        aria-activedescendant={matches[cursor] ? `palette-${cursor}` : undefined}
        aria-label="Search commands"
        placeholder="Pay, approvals, history…"
        autoComplete="off"
        spellCheck={false}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setCursor(0);
        }}
        onKeyDown={onKeyDown}
        className="h-10 w-full rounded-sm border border-line-2 bg-surface px-3 text-sm text-ink placeholder:text-ink-3 focus-visible:outline-2 focus-visible:outline-accent"
      />
      <ul id="palette-list" role="listbox" className="mt-3 max-h-72 overflow-y-auto">
        {matches.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">No matches.</li>}
        {matches.map((c, i) => (
          <li key={c.label} id={`palette-${i}`} role="option" aria-selected={i === cursor}>
            <button
              type="button"
              onClick={() => run(c)}
              onPointerEnter={() => setCursor(i)}
              className={`flex w-full items-center gap-3 rounded-sm px-3 py-2 text-left text-sm ${i === cursor ? 'bg-accent-soft text-ink' : 'text-ink-2'}`}
            >
              <c.icon aria-hidden="true" className="h-4 w-4 flex-none text-accent" />
              <span className="flex-1">{c.label}</span>
              {c.hint && <span className="text-xs text-ink-3">{c.hint}</span>}
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
