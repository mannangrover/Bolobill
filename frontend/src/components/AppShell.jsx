import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, CreditCard, Repeat, CheckCircle2, History, User, LogOut, Command } from 'lucide-react';
import CommandPalette from './CommandPalette';
import { useAuth } from '../context/AuthContext';
import { useApprovals } from '../context/ApprovalsContext';
import ApprovalModal from './ApprovalModal';
import ThemeToggle from './ThemeToggle';
import Logo from './Logo';
import Button from './ui/Button';
import PageLoader from './ui/PageLoader';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pay', label: 'Pay a Bill', icon: CreditCard },
  { to: '/recurring', label: 'Recurring', icon: Repeat },
  { to: '/approvals', label: 'Approvals', icon: CheckCircle2, badge: true },
  { to: '/history', label: 'History', icon: History },
  { to: '/profile', label: 'Profile', icon: User },
];

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

function PendingBadge({ count, compact = false }) {
  if (!count) return null;
  return (
    <span
      aria-label={`${count} pending`}
      className={`rounded-full bg-warn-soft font-semibold tabular-nums text-warn-text ${
        compact ? 'absolute -right-2 -top-1 min-w-4 px-1 text-[10px] leading-4' : 'ml-auto px-1.5 text-xs leading-5'
      }`}
    >
      {count}
    </span>
  );
}

function SideNav({ pendingCount }) {
  return (
    <nav aria-label="Main" className="mt-6 flex-1 space-y-0.5">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-sm px-3 py-2 text-sm font-medium transition-colors ${FOCUS} ${
              isActive ? 'bg-accent-soft text-accent' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
            }`
          }
        >
          <Icon aria-hidden="true" className="h-4 w-4 flex-none" />
          {label}
          {badge && <PendingBadge count={pendingCount} />}
        </NavLink>
      ))}
    </nav>
  );
}

function BottomNav({ pendingCount }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {NAV_ITEMS.map(({ to, label, icon: Icon, end, badge }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            `flex flex-col items-center gap-1 py-2 text-[11px] font-medium transition-colors ${FOCUS} ${
              isActive ? 'text-accent' : 'text-ink-3 hover:text-ink'
            }`
          }
        >
          <span className="relative">
            <Icon aria-hidden="true" className="h-5 w-5" />
            {badge && <PendingBadge count={pendingCount} compact />}
          </span>
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const { pendingCount, refresh } = useApprovals();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const paletteButton = (
    <Button variant="secondary" size="sm" onClick={() => setPaletteOpen(true)} aria-label="Open command palette" className="gap-2">
      <Command aria-hidden="true" className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Search</span>
      <kbd className="rounded-xs border border-line px-1 text-[10px] text-ink-3">Ctrl K</kbd>
    </Button>
  );

  return (
    <div className="min-h-screen bg-page lg:flex">
      <aside className="hidden border-r border-line bg-surface px-3 py-5 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:flex-none lg:flex-col">
        <div className="flex items-center justify-between gap-2 px-2">
          <Logo subtitle="Bill manager" />
          <ThemeToggle />
        </div>

        <div className="mt-4">{paletteButton}</div>
        <SideNav pendingCount={pendingCount} />

        <div className="mt-4 border-t border-line pt-4">
          <p className="truncate px-2 text-sm font-medium text-ink">{user?.name}</p>
          <p className="truncate px-2 text-xs text-ink-3">{user?.email}</p>
          <Button variant="secondary" size="sm" onClick={logout} className="mt-3 w-full">
            <LogOut aria-hidden="true" className="h-4 w-4" />
            Log Out
          </Button>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          {paletteButton}
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={logout} aria-label="Log out">
            <LogOut aria-hidden="true" className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main id="main" className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      <BottomNav pendingCount={pendingCount} />
      <ApprovalModal onDecided={refresh} />
      <CommandPalette key={paletteOpen ? 'open' : 'closed'} open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
