import { LayoutDashboard, KeyRound, FolderKanban, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { Logo } from './Logo';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/proyectos', label: 'Proyectos', icon: FolderKanban, end: false },
  { to: '/licencias', label: 'Licencias', icon: KeyRound, end: false },
];

export function Shell() {
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,rgba(34,255,136,0.08),transparent_32%),radial-gradient(circle_at_80%_0%,rgba(61,139,255,0.08),transparent_28%)]" />
      <div className="relative flex min-h-screen">
        <aside
          className={`fixed inset-y-0 left-0 z-30 w-64 border-r border-white/8 bg-[#0c0c0c]/95 backdrop-blur transition-transform lg:static lg:translate-x-0 ${
            open ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-full flex-col px-4 py-5">
            <div className="mb-8 flex items-center justify-between px-2">
              <Logo />
              <button
                type="button"
                className="rounded-md p-1 text-zinc-400 lg:hidden"
                onClick={() => setOpen(false)}
                aria-label="Cerrar menú"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="space-y-1">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                      isActive
                        ? 'bg-[#22ff88]/12 text-[#22ff88] shadow-[inset_0_0_0_1px_rgba(34,255,136,0.35)]'
                        : 'text-zinc-400 hover:bg-white/4 hover:text-white'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-auto rounded-2xl border border-white/8 bg-[#111111] p-3">
              <p className="truncate text-xs text-zinc-500">Sesión</p>
              <p className="truncate text-sm text-zinc-200">{user?.email}</p>
              <button
                type="button"
                onClick={() => void signOut()}
                className="mt-3 inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Cerrar sesión
              </button>
            </div>
          </div>
        </aside>

        {open ? (
          <button
            type="button"
            aria-label="Cerrar menú"
            className="fixed inset-0 z-20 bg-black/60 lg:hidden"
            onClick={() => setOpen(false)}
          />
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/8 bg-[#0a0a0a]/80 px-4 py-3 backdrop-blur lg:px-8">
            <button
              type="button"
              className="rounded-lg border border-white/10 p-2 text-zinc-300 lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu className="h-4 w-4" />
            </button>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
              Control de licencias
            </p>
            <span className="rounded-full border border-[#22ff88]/30 bg-[#22ff88]/10 px-2.5 py-1 font-mono text-[10px] text-[#22ff88]">
              LIVE
            </span>
          </header>
          <main className="flex-1 px-4 py-6 lg:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
