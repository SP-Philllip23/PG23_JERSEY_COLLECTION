import { LogIn, LogOut, Plus, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth';
import { InstallButton } from './InstallButton';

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
  const { owner, logout } = useAuth();
  const online = useOnline();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-900/75 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link to="/" className="group flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-9 w-9 transition group-hover:scale-105" />
            <div className="leading-none">
              <div className="display text-xl">PG23</div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-400">
                Jersey Collection
              </div>
            </div>
          </Link>

          <nav className="ml-auto flex items-center gap-2">
            <InstallButton />
            {owner ? (
              <>
                <NavLink to="/jerseys/new" className="btn-primary !px-3">
                  <Plus size={16} />
                  <span className="hidden sm:inline">Add jersey</span>
                </NavLink>
                <button
                  className="btn-ghost !px-3"
                  title="Log out"
                  onClick={async () => {
                    await logout();
                    navigate('/');
                  }}
                >
                  <LogOut size={16} />
                  <span className="hidden md:inline">Log out</span>
                </button>
              </>
            ) : (
              <NavLink to="/login" className="btn-ghost !px-3" title="Owner login">
                <LogIn size={16} />
                <span className="hidden sm:inline">Owner</span>
              </NavLink>
            )}
          </nav>
        </div>
        {!online && (
          <div className="flex items-center justify-center gap-2 bg-gold-400/10 py-1.5 text-xs font-medium text-gold-400">
            <WifiOff size={14} /> You’re offline. Showing your saved collection.
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-6 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-white/[0.05] py-6 text-center text-xs text-ink-400">
        PG23 Jersey Collection · Made with care in Visual Studio Code
      </footer>
    </div>
  );
}
