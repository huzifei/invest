import { Routes, Route, NavLink, Outlet, useLocation } from 'react-router-dom';
import Watchlist from './pages/Watchlist';
import StockQuery from './pages/StockQuery';
import FundamentalReport from './pages/FundamentalReport';
import SentimentAnalysis from './pages/SentimentAnalysis';
import History from './pages/History';
import Reminders from './pages/Reminders';
import Settings from './pages/Settings';

const tabs = [
  { to: '/', label: '自选股', icon: '📈' },
  { to: '/stock', label: '个股', icon: '🔍' },
  { to: '/reminders', label: '提醒', icon: '🔔' },
  { to: '/settings', label: '我的', icon: '⚙️' }
];

function Layout() {
  const loc = useLocation();
  const hideNav = loc.pathname.startsWith('/fundamental') || loc.pathname.startsWith('/sentiment');
  return (
    <div className="min-h-full flex flex-col max-w-2xl mx-auto">
      <header className="sticky top-0 z-10 bg-slate-900/90 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div className="font-semibold text-slate-100">市场投资专家</div>
        <div className="text-xs text-slate-500">基本面 · 情绪 · 自选监控</div>
      </header>
      <main className="flex-1 px-3 py-4 pb-24">
        <Outlet />
      </main>
      {!hideNav && (
        <nav className="fixed bottom-0 inset-x-0 max-w-2xl mx-auto bg-slate-900/95 backdrop-blur border-t border-slate-800 flex">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.to === '/'}
              className={({ isActive }) => `flex-1 py-2 pb-safe text-center text-xs ${isActive ? 'text-blue-400' : 'text-slate-400'}`}
            >
              <div className="text-lg leading-none">{t.icon}</div>
              <div className="mt-1">{t.label}</div>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Watchlist />} />
        <Route path="/stock" element={<StockQuery />} />
        <Route path="/stock/:code" element={<StockQuery />} />
        <Route path="/sentiment/:code" element={<SentimentAnalysis />} />
        <Route path="/fundamental/:code" element={<FundamentalReport />} />
        <Route path="/fundamental" element={<FundamentalReport />} />
        <Route path="/history" element={<History />} />
        <Route path="/reminders" element={<Reminders />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
