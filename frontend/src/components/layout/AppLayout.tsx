import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ClipboardList, Package, Wrench,
  AlertTriangle, BookOpen, BarChart3, Settings,
  Bell, LogOut, Menu, X, Users,
} from 'lucide-react';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/auth.store';
import { authApi } from '../../api/auth.api';
import { apiClient } from '../../api/client';
import clsx from 'clsx';

// Each nav item specifies which roles can see it.
// Empty allowedRoles means ALL authenticated users can see it.
const NAV_ITEMS = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    allowedRoles: [], // everyone
  },
  {
    to: '/requests',
    label: 'Requests',
    icon: ClipboardList,
    allowedRoles: [], // everyone
  },
  {
    to: '/assets',
    label: 'Assets',
    icon: Package,
    allowedRoles: ['technician', 'supervisor', 'admin', 'service_desk', 'management'],
  },
  {
    to: '/maintenance',
    label: 'Maintenance',
    icon: Wrench,
    allowedRoles: ['technician', 'supervisor', 'admin', 'management'],
  },
  {
    to: '/incidents',
    label: 'Incidents',
    icon: AlertTriangle,
    allowedRoles: ['service_desk', 'supervisor', 'admin', 'management', 'technician'],
  },
  {
    to: '/knowledge',
    label: 'Knowledge',
    icon: BookOpen,
    allowedRoles: [], // everyone
  },
  {
    to: '/analytics',
    label: 'Analytics',
    icon: BarChart3,
    allowedRoles: ['supervisor', 'admin', 'management', 'service_desk'],
  },
  {
    to: '/admin',
    label: 'Admin',
    icon: Settings,
    allowedRoles: ['admin'],
  },
];

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, signOut } = useAuthStore();
  const navigate = useNavigate();

  const roles = user?.roles ?? [];

  // Filter nav items based on role
  const visibleNav = NAV_ITEMS.filter(
    (item) =>
      item.allowedRoles.length === 0 ||
      item.allowedRoles.some((r) => roles.includes(r)),
  );

  // Unread notifications count
  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiClient.get('/notifications').then((r) => r.data),
    refetchInterval: 60_000,
  });
  const unreadCount = (notifications ?? []).filter((n: any) => !n.isRead).length;

  const handleLogout = async () => {
    await authApi.logout().catch(() => {});
    signOut();
    navigate('/login');
  };

  // Role badge shown under user name
  const primaryRole = roles.find((r) =>
    ['admin', 'supervisor', 'service_desk', 'technician', 'management'].includes(r)
  ) ?? roles[0] ?? 'user';

  const roleBadgeClass: Record<string, string> = {
    admin: 'bg-red-100 text-red-700',
    supervisor: 'bg-purple-100 text-purple-700',
    service_desk: 'bg-blue-100 text-blue-700',
    technician: 'bg-green-100 text-green-700',
    management: 'bg-orange-100 text-orange-700',
    student: 'bg-gray-100 text-gray-600',
    staff: 'bg-gray-100 text-gray-600',
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* ── Sidebar ──────────────────────────────────────────────────── */}
      <aside className={clsx(
        'fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-white border-r border-gray-200 transition-transform duration-200',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )}>
        {/* Logo */}
        <div className="flex h-16 items-center gap-3 px-4 border-b border-gray-200 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white font-bold text-sm select-none">
            AMU
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-900 leading-none">SupportHub</p>
            <p className="text-xs text-gray-400 mt-0.5">Arba Minch University</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {visibleNav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
                )
              }
            >
              <Icon size={18} className="shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* User info */}
        <div className="border-t border-gray-200 p-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-700 text-sm font-semibold select-none">
              {user?.fullName?.charAt(0).toUpperCase() ?? 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate leading-none">{user?.fullName}</p>
              <p className="text-xs text-gray-400 truncate mt-0.5">{user?.universityId}</p>
              <span className={clsx(
                'inline-block mt-1 px-1.5 py-0.5 rounded text-xs font-medium capitalize',
                roleBadgeClass[primaryRole] ?? 'bg-gray-100 text-gray-600',
              )}>
                {primaryRole.replace('_', ' ')}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="text-gray-400 hover:text-red-500 transition-colors shrink-0"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Main content ─────────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-gray-200 bg-white px-4 sm:px-6 shrink-0">
          <button
            className="lg:hidden text-gray-500 hover:text-gray-700"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle menu"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="flex-1" />

          {/* Notification bell */}
          <button
            className="relative text-gray-500 hover:text-gray-700 transition-colors"
            aria-label="Notifications"
            onClick={() => navigate('/dashboard')}
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white text-xs font-bold">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
