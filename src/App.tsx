import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider';
import { Shell } from './components/Shell';
import { DashboardPage } from './pages/DashboardPage';
import { LicensesPage } from './pages/LicensesPage';
import { LoginPage } from './pages/LoginPage';
import { ProjectsPage } from './pages/ProjectsPage';

function RequireAuth() {
  const { loading, session, configured } = useAuth();
  if (!configured) return <LoginPage />;
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#0a0a0a] text-sm text-zinc-400">
        Comprobando sesión…
      </div>
    );
  }
  if (!session) return <Navigate to="/login" replace />;
  return <Shell />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/proyectos" element={<ProjectsPage />} />
        <Route path="/licencias" element={<LicensesPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
