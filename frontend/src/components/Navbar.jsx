import { Link } from 'react-router-dom';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';
import { buttonClasses } from './ui/buttonClasses';

export default function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" aria-label="BoloBill home" className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          <Logo />
        </Link>
        <nav aria-label="Account" className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <Link to="/login" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
            Log In
          </Link>
          <Link to="/login?mode=signup" className={buttonClasses({ variant: 'primary', size: 'sm' })}>
            Get Started
          </Link>
        </nav>
      </div>
    </header>
  );
}
