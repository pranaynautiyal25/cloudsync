import { Routes, Route, Navigate } from 'react-router-dom';
import { getUser } from './services/api';

import LandingPage from './pages/LandingPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import InstancesPage from './pages/InstancesPage.jsx';
import ManualCreatePage from './pages/ManualCreatePage.jsx';
import AutomatedCreatePage from './pages/AutomatedCreatePage.jsx';
import StatsComparisonPage from './pages/StatsComparisionPage.jsx';
import InstancePage from './pages/InstancePage.jsx';

// Only for logged-in users
function RequireUser({ children }) {
  return getUser() ? children : <Navigate to="/login" replace />;
}

// Only for visitors (logged-in users go to the dashboard)
function PublicOnly({ children }) {
  return getUser() ? <Navigate to="/dashboard" replace /> : children;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<PublicOnly><AuthPage mode="login" /></PublicOnly>} />
      <Route path="/signup" element={<PublicOnly><AuthPage mode="signup" /></PublicOnly>} />

      <Route path="/dashboard" element={<RequireUser><Dashboard /></RequireUser>}>
        <Route index element={<InstancesPage />} />
        <Route path="create/manual" element={<ManualCreatePage />} />
        <Route path="create/automated" element={<AutomatedCreatePage />} />
        <Route path="compare" element={<StatsComparisonPage />} />
        <Route path="instances/:id" element={<InstancePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;