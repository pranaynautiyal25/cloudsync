import { useEffect, useRef, useState } from 'react';
import { useAdditional } from '../context/AdditionalContext.jsx';
import { streamUrl } from '../services/api';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'stats', label: 'Stats' },
  { key: 'user', label: 'Your actions' },
];

// Live log panel: saved user logs first, then everything that arrives on the stream
function InstanceActivity({ instanceId, initialLogs }) {
  const [logs, setLogs] = useState(initialLogs);
  const [filter, setFilter] = useState('all');
  const listRef = useRef(null);
  const { addAdditional } = useAdditional();

  // Listen to the live log stream (keep the last 100)
  useEffect(() => {
    const source = new EventSource(streamUrl(`/api/history/${instanceId}/logs/stream`));
    source.addEventListener('log', (event) => {
      const log = JSON.parse(event.data);
      setLogs((old) => [...old, log].slice(-100));
    });
    return () => source.close();
  }, [instanceId]);

  // Newest log at the bottom: scroll down when something is added
  useEffect(() => {
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [logs, filter]);

  const visible = filter === 'all' ? logs : logs.filter((log) => log.source === filter);
  const recentLogs = [...logs].slice(-10);

  const addRecentLogs = () => {
    const summary = recentLogs.length
      ? recentLogs.map((log) => `${new Date(log.ts).toLocaleTimeString()} · ${log.source === 'user' ? 'you' : 'stats'} · ${log.message}`).join(' | ')
      : 'No logs yet.';

    addAdditional({
      type: 'logs',
      label: 'Recent logs (10)',
      details: summary,
    });
  };

  const handleCardClick = (event) => {
    if (event.target.closest('button')) return;
    addRecentLogs();
  };

  return (
    <section className="card activity" onClick={handleCardClick}>
      <div className="activity-head">
        <h2>Activity</h2>
        <div className="activity-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={(e) => { e.stopPropagation(); addRecentLogs(); }}>
            Add recent logs
          </button>
          <div className="filters">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                className={filter === f.key ? 'filter active' : 'filter'}
                onClick={(e) => {
                  e.stopPropagation();
                  setFilter(f.key);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ul className="log-list" ref={listRef}>
        {visible.length === 0 && <li className="log-empty">No logs yet. New ones arrive live.</li>}
        {visible.map((log, i) => (
          <li key={`${log.ts}-${i}`} className={`log ${log.source}`}>
            <span className="log-time">{new Date(log.ts).toLocaleTimeString()}</span>
            <span className="log-tag">{log.source === 'user' ? 'you' : 'stats'}</span>
            <span className="log-message">{log.message}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default InstanceActivity;