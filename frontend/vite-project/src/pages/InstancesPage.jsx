import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getInstances } from '../services/api';
import { resourceLabel } from '../constants';

export const STATUS_LABEL = { active: 'Active', halted: 'Paused' };

function InstancesPage() {
  const [instances, setInstances] = useState(null); // null = still loading
  const [error, setError] = useState('');

  // Load now, then refresh every 10 seconds
  useEffect(() => {
    function load() {
      getInstances().then(setInstances).catch((err) => setError(err.message));
    }
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (instances === null) return <p className="muted">Loading...</p>;

  return (
    <div>
      <h2>Your instances</h2>

      {instances.length === 0 ? (
        <div className="card empty">
          <p>No instances yet.</p>
          <Link className="btn btn-primary" to="/dashboard/create/manual">Create manual</Link>
        </div>
      ) : (
        <ul className="instance-list">
          {instances.map((instance) => (
            <li key={instance.instanceId}>
              <Link className="card instance-row" to={`/dashboard/instances/${instance.instanceId}`}>
                <div>
                  <strong>{instance.name}</strong>
                  <p className="muted">
                    {resourceLabel(instance.resourceType)} on {instance.serviceName} · created{' '}
                    {new Date(instance.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className={`badge ${instance.status}`}>{STATUS_LABEL[instance.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default InstancesPage;