import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import { AudioLines, Database, FlaskConical, Gauge, Mic, Star, Trophy, type LucideIcon } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { isMockApi } from '../../api';

// Add a route in App.tsx and set `to` here to switch a planned module on.
const NAV: { label: string; icon: LucideIcon; to?: string }[] = [
  { label: 'Experiments', icon: AudioLines, to: '/experiments' },
  { label: 'Benchmarks', icon: Gauge, to: '/benchmarks' },
  { label: 'Leaderboard', icon: Trophy },
  { label: 'Datasets', icon: Database, to: '/datasets' },
  { label: 'Human rating', icon: Star },
  { label: 'Voice cloning', icon: Mic },
  { label: 'Resources', icon: FlaskConical },
];

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col gap-6 border-b border-gray-200 bg-white px-3 py-5 md:w-60 md:flex-none md:border-r md:border-b-0">
        <div className="px-2">
          <Typography sx={{ fontWeight: 600, fontSize: 16 }}>DigiPay</Typography>
          <Typography variant="caption" color="text.secondary">Speech AI Evaluation</Typography>
        </div>
        <nav aria-label="Primary" className="flex flex-wrap gap-1 md:flex-col">
          {NAV.map(({ label, icon: Icon, to }) =>
            to ? (
              <NavLink
                key={label}
                to={to}
                className={({ isActive }) =>
                  `flex min-h-10 items-center gap-2.5 rounded-md px-2.5 font-semibold ${isActive ? 'bg-blue-50 text-blue-700' : 'text-gray-700 hover:bg-gray-50'}`
                }
              >
                <Icon size={17} aria-hidden /> {label}
              </NavLink>
            ) : (
              <span key={label} aria-disabled="true" className="flex min-h-9 items-center gap-2.5 px-2.5 text-gray-500">
                <Icon size={17} aria-hidden /> {label}
                <Chip size="small" variant="outlined" label="Soon" className="ml-auto" />
              </span>
            ),
          )}
        </nav>
        {isMockApi && (
          <Typography variant="caption" color="text.secondary" className="mt-auto px-2">
            Experiments use the mock backend
          </Typography>
        )}
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">
        <Outlet />
      </main>
    </div>
  );
}
