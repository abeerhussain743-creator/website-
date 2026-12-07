import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  TrendingUp,
  Scale,
  Waves,
  BookOpen,
  ListChecks,
  ShoppingBag,
  Package,
  Landmark,
  CreditCard,
  Receipt,
  Users,
  Building2,
  Percent,
  CalendarCheck2,
  ScrollText,
  Settings,
  LogOut,
  Library,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './AppLayout.css';

const groups = [
  {
    label: 'Overview',
    items: [{ to: '/app', end: true, label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Statements',
    items: [
      { to: '/app/profit-loss', label: 'Profit & Loss', icon: TrendingUp },
      { to: '/app/balance-sheet', label: 'Balance Sheet', icon: Scale },
      { to: '/app/cash-flow', label: 'Cash Flow', icon: Waves },
      { to: '/app/general-ledger', label: 'General Ledger', icon: BookOpen },
      { to: '/app/trial-balance', label: 'Trial Balance', icon: ListChecks },
      { to: '/app/accounts', label: 'Chart of Accounts', icon: Library },
    ],
  },
  {
    label: 'Commerce',
    items: [
      { to: '/app/sales', label: 'Shopify Sales', icon: ShoppingBag },
      { to: '/app/inventory', label: 'Inventory', icon: Package },
      { to: '/app/customers', label: 'Customers', icon: Users },
      { to: '/app/vendors', label: 'Vendors', icon: Building2 },
    ],
  },
  {
    label: 'Treasury',
    items: [
      { to: '/app/bank', label: 'Bank Reconciliation', icon: Landmark },
      { to: '/app/payouts', label: 'Payouts', icon: CreditCard },
      { to: '/app/expenses', label: 'Expenses', icon: Receipt },
      { to: '/app/tax', label: 'Tax Reports', icon: Percent },
    ],
  },
  {
    label: 'Close',
    items: [
      { to: '/app/fiscal-close', label: 'Fiscal Closing', icon: CalendarCheck2 },
      { to: '/app/settings', label: 'Settings', icon: Settings },
      { to: '/app/audit', label: 'Audit Log', icon: ScrollText },
    ],
  },
];

export default function AppLayout() {
  const { user, company, logout } = useAuth();

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-glyph" aria-hidden />
          <div>
            <strong>Meridian</strong>
            <small>{company?.companyName || 'Books'}</small>
          </div>
        </div>

        <nav className="sidebar-nav">
          {groups.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-label">{group.label}</p>
              {group.items.map(({ to, label, icon: Icon, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) => (isActive ? 'active' : undefined)}
                >
                  <Icon size={15} strokeWidth={1.75} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-user">
          <div>
            <strong>{user?.name}</strong>
            <small>
              {user?.role} · {user?.email}
            </small>
          </div>
          <button type="button" className="btn secondary icon-btn" onClick={logout} title="Sign out">
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-company">
            <span className="eyebrow">Company</span>
            <strong>{company?.companyName || 'Meridian Books'}</strong>
          </div>
          <div className="topbar-meta">
            <span>Fiscal year {new Date().getFullYear()}</span>
            <span className="dot" aria-hidden />
            <span>{user?.role}</span>
          </div>
        </header>
        <main className="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
