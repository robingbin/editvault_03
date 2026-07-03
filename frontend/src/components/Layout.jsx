import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { LayoutGrid, Users, Monitor, Settings, LogOut, Menu, X, Clapperboard, ReceiptText, User } from 'lucide-react';
import Sidebar from './Sidebar';
import NotificationsBell from './NotificationsBell';
import { useAuth } from '../context/AuthContext';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from './ui/alert-dialog';

const adminNav = [
  { to: '/admin',          label: 'Dashboard',        icon: LayoutGrid, end: true },
  { to: '/admin/clients',  label: 'Clients',          icon: Users },
  { to: '/admin/portal',   label: 'Client Page',      icon: Monitor },
  { to: '/admin/settings', label: 'Account Settings', icon: Settings },
];
const clientNav = [
  { to: '/portal', label: 'Dashboard', icon: Monitor, end: true },
];

/* Bottom navigation shown on mobile only. Kept short for reachability. */
const bottomAdmin = [
  { to: '/admin',          label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/admin/clients',  label: 'Clients',   icon: Users },
  { to: '/admin/portal',   label: 'Preview',   icon: Monitor },
  { to: '/profile',        label: 'Profile',   icon: User },
];
const bottomClient = [
  { to: '/portal',   label: 'Dashboard', icon: Monitor, end: true },
  { to: '/profile',  label: 'Profile',   icon: User },
];

export default function Layout() {
  const { profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const initial = (profile?.full_name || profile?.username || '?').slice(0, 1).toUpperCase();
  const navItems = isAdmin ? adminNav : clientNav;
  const bottomItems = isAdmin ? bottomAdmin : bottomClient;

  const doLogout = async () => {
    setConfirmLogout(false);
    setDrawerOpen(false);
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-[#070d0e] text-[#e6f7f6]">
      {/* Desktop sidebar */}
      <Sidebar />

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-[#0a1112] border-r border-[#152223] flex flex-col animate-in slide-in-from-left duration-200">
            <div className="h-16 flex items-center gap-2.5 px-4 border-b border-[#152223]">
              <div className="w-9 h-9 rounded-lg bg-[#0f1f20] border border-[#243334] flex items-center justify-center">
                <Clapperboard className="w-5 h-5 text-[#2dd4bf]" />
              </div>
              <div className="flex-1">
                <div className="text-[15px] font-semibold tracking-tight text-[#e6f7f6]">EditVault</div>
                <div className="text-[10.5px] uppercase tracking-wider text-[#6b8788]">{isAdmin ? 'Admin Console' : 'Client Portal'}</div>
              </div>
              <button
                data-testid="mobile-drawer-close"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-md text-[#a8bcbd] hover:bg-[#101a1b]"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((it) => (
                <NavLink
                  key={it.to}
                  to={it.to}
                  end={it.end}
                  onClick={() => setDrawerOpen(false)}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 px-4 py-3 rounded-lg text-[15px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#0f2020] text-[#2dd4bf] border border-[#1e3a3b]'
                        : 'text-[#a8bcbd] hover:bg-[#101a1b] hover:text-[#e6f7f6] border border-transparent'
                    }`
                  }
                >
                  <it.icon className="w-5 h-5" />
                  <span>{it.label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="p-3 border-t border-[#152223] space-y-2">
              <div className="flex items-center gap-3 px-2 py-2">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#134e4a] to-[#0d3d3a] flex items-center justify-center text-[#5eead4] text-base font-semibold">{initial}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-[#e6f7f6] truncate">{profile?.full_name || profile?.username}</div>
                  <div className="text-[11px] text-[#6b8788] truncate capitalize">{profile?.role}</div>
                </div>
              </div>
              <button
                data-testid="mobile-drawer-logout"
                onClick={() => setConfirmLogout(true)}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-3 rounded-lg border border-[#5b1e1e] bg-[#2a1414] text-[#f87171] hover:bg-[#3a1818] text-sm font-semibold transition-colors"
              >
                <LogOut className="w-4 h-4" /> Log out
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile sticky header */}
        <header data-testid="mobile-header" className="md:hidden h-14 sticky top-0 z-30 bg-[#0a1112]/95 backdrop-blur border-b border-[#152223] flex items-center px-3 gap-2">
          <button
            data-testid="mobile-menu-btn"
            onClick={() => setDrawerOpen(true)}
            className="p-2 rounded-md text-[#a8bcbd] hover:bg-[#101a1b] active:scale-95 transition-transform"
            aria-label="Open menu"
          >
            <Menu className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0f1f20] border border-[#243334] flex items-center justify-center shrink-0">
              <Clapperboard className="w-4 h-4 text-[#2dd4bf]" />
            </div>
            <div className="text-[15px] font-semibold tracking-tight text-[#e6f7f6] truncate">EditVault</div>
          </div>
          <NotificationsBell />
          <button
            onClick={() => navigate('/profile')}
            aria-label="Profile"
            className="w-9 h-9 rounded-full bg-gradient-to-br from-[#134e4a] to-[#0d3d3a] flex items-center justify-center text-[#5eead4] text-sm font-semibold active:scale-95 transition-transform"
          >
            {initial}
          </button>
        </header>

        {/* Desktop topbar */}
        <header className="hidden md:flex h-16 sticky top-0 z-20 bg-[#0a1112]/85 backdrop-blur border-b border-[#152223] items-center px-8 gap-3">
          <div className="flex-1" />
          <NotificationsBell />
          <div className="flex items-center gap-2 pl-3 ml-1 border-l border-[#152223]">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#134e4a] to-[#0d3d3a] flex items-center justify-center text-[#5eead4] text-xs font-semibold">{initial}</div>
            <div className="leading-tight">
              <div className="text-sm text-[#e6f7f6]">{profile?.full_name || profile?.username}</div>
              <div className="text-[11px] text-[#6b8788] capitalize">{profile?.role}</div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8">
          <Outlet />
        </main>

        {/* Mobile bottom nav */}
        <MobileBottomNav items={bottomItems} />
      </div>

      {/* Logout confirmation */}
      <AlertDialog open={confirmLogout} onOpenChange={setConfirmLogout}>
        <AlertDialogContent className="bg-[#0a1112] border border-[#243334] text-[#e6f7f6]">
          <AlertDialogHeader>
            <AlertDialogTitle>Log out?</AlertDialogTitle>
            <AlertDialogDescription className="text-[#7c9394]">
              You&rsquo;ll need to sign in again to access your workspace.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-[#0f1819] border-[#243334] text-[#a8bcbd] hover:bg-[#152223]">Cancel</AlertDialogCancel>
            <AlertDialogAction
              data-testid="logout-confirm-btn"
              onClick={doLogout}
              className="bg-[#7f1d1d] hover:bg-[#991b1b] text-white"
            >
              Log out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MobileBottomNav({ items }) {
  const location = useLocation();
  return (
    <nav
      data-testid="mobile-bottom-nav"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0a1112]/95 backdrop-blur border-t border-[#152223] flex items-stretch pb-[env(safe-area-inset-bottom)]"
    >
      {items.map((it) => {
        const active = it.end ? location.pathname === it.to : location.pathname.startsWith(it.to);
        return (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className={`flex-1 flex flex-col items-center justify-center py-2 gap-0.5 text-[10.5px] font-medium ${
              active ? 'text-[#2dd4bf]' : 'text-[#7c9394] active:text-[#e6f7f6]'
            }`}
          >
            <it.icon className={`w-5 h-5 ${active ? 'text-[#2dd4bf]' : 'text-[#7c9394]'}`} />
            <span>{it.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

// Re-exported so other components can import if needed.
export { MobileBottomNav };
