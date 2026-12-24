import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './features/experiments/DashboardPage';
import { PlaygroundPage } from './features/playground/PlaygroundPage';

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/experiments" element={<DashboardPage />} />
        <Route path="/experiments/:experimentId" element={<PlaygroundPage />} />
        <Route path="*" element={<Navigate to="/experiments" replace />} />
      </Route>
    </Routes>
  );
}
