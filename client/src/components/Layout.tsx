import { LogIn, LogOut, Plus, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth';
import { Avatar } from './Avatar';
import { InstallButton } from './InstallButton';
import { ThemeToggle } from './ThemeToggle';

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

export function Layout() {
  const { user, logout } = useAuth();
  const links: [string, string][] = [
    ['/', 'Home'],
    ['/showcase', 'PG23 Collection'],
    ['/members', 'Members'],
    ...(user
      ? ([
          ['/collection', 'My collection'],
          ['/wishlist', 'Wishlist'],
          ['/goals', 'Goals'],
          ['/stats', 'Stats'],
        ] as [string, string][])
      : []),
  ];
  const online = useOnline();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-fg/[0.06] bg-ink-900/75 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link to="/" className="group flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-9 w-9 transition group-hover:scale-105" />
            <div className="leading-none">
              <div className="display text-xl">PG23</div>
              <div className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-400">
                Jersey Collection
              </div>
            </div>
          </Link>

          <nav className="ml-2 hidden items-center gap-1 xl:flex">
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-fg/[0.06] text-ink-100' : 'text-ink-400 hover:text-ink-100'
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>

          <nav className="ml-auto flex items-center gap-2">
            <InstallButton />
            <ThemeToggle />
            {user ? (
              <>
                <NavLink to="/jerseys/new" className="btn-primary !px-3">
                  <Plus size={16} />
                  <span className="hidden sm:inline">Add jersey</span>
                </NavLink>
                <div className="flex items-center gap-2 rounded-xl border border-fg/10 bg-fg/[0.03] py-1 pl-1 pr-1">
                  <Link
                    to="/profile"
                    className="flex items-center gap-2 rounded-lg pr-1 hover:text-ink-100"
                    title="My profile"
                  >
                    <Avatar user={user} />
                    <span className="hidden max-w-32 truncate text-sm font-semibold lg:inline xl:hidden">
                      {user.name}
                    </span>
                  </Link>
                  <button
                    className="rounded-lg p-2 text-ink-400 transition hover:bg-fg/[0.06] hover:text-ink-100"
                    title="Log out"
                    aria-label="Log out"
                    onClick={async () => {
                      await logout();
                      navigate('/');
                    }}
                  >
                    <LogOut size={16} />
                  </button>
                </div>
              </>
            ) : (
              <>
                <NavLink to="/login" className="btn-ghost !px-3">
                  <LogIn size={16} />
                  <span className="hidden sm:inline">Log in</span>
                </NavLink>
                <NavLink to="/register" className="btn-primary !px-3">
                  Sign up
                </NavLink>
              </>
            )}
          </nav>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-4 pb-2 xl:hidden">
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end
              className={({ isActive }) =>
                `shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${
                  isActive ? 'bg-fg/[0.06] text-ink-100' : 'text-ink-400'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-gold-400/10 py-1.5 text-xs font-medium text-gold-400">
            <WifiOff size={14} /> You’re offline. Showing your saved collection.
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-6 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-fg/[0.05] py-6 text-center text-xs text-ink-400">
        PG23 Jersey Collection · Made with care in Visual Studio Code
      </footer>
    </div>
  );
}
