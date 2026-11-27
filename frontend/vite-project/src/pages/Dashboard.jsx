import { Outlet, useNavigate } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { getUser, logout } from '../services/api';
import Topbar from '../components/Topbar.jsx';
import Chatbot from '../components/Chatbot.jsx';
import Sidebar from '../components/Sidebar.jsx';
import AdditionalContext from '../context/AdditionalContext.jsx';

// Layout: top bar, navigation (left), current page (middle), chatbot (right)
function Dashboard() {
  const user = getUser();
  const navigate = useNavigate();
  const [additional, setAdditional] = useState([]);

  const addAdditional = (item) => {
    const nextItem = {
      id: item.id || `${item.type}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      type: item.type || 'custom',
      label: item.label || 'Additional context',
      details: item.details || '',
    };

    setAdditional((old) => {
      const exists = old.some(
        (entry) => entry.type === nextItem.type && entry.label === nextItem.label && entry.details === nextItem.details
      );
      if (exists) return old;
      return [...old, nextItem];
    });
  };

  const removeAdditional = (id) => {
    setAdditional((old) => old.filter((item) => item.id !== id));
  };

  const clearAdditional = () => setAdditional([]);

  const value = useMemo(() => ({ additional, addAdditional, removeAdditional, clearAdditional }), [additional]);

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <AdditionalContext.Provider value={value}>
      <div className="shell">
        <Topbar name={user.name} onLogout={handleLogout} />
        <div className="shell-body">
          <aside className="shell-nav"><Sidebar /></aside>
          <main className="shell-main"><Outlet /></main>
          <aside className="shell-chat"><Chatbot /></aside>
        </div>
      </div>
    </AdditionalContext.Provider>
  );
}

export default Dashboard;