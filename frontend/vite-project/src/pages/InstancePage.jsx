import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LineChart, Line, YAxis, ResponsiveContainer } from 'recharts';
import { getInstanceHistory, pauseInstance, resumeInstance, deleteInstance } from '../services/api';
import { METRICS, SERVICES, resourceLabel } from '../constants';
import InstanceActivity from '../components/InstanceActivity.jsx';
import { STATUS_LABEL } from './InstancesPage.jsx';

function toMetricValue(value) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function getMetricValue(stats, metricKey) {
  if (!stats) return null;

  const aliases = {
    availabilityPercent: ['availabilityPercent', 'availability', 'utilizationPercent'],
    latencyMs: ['latencyMs', 'loadedLatencyMs', 'latency'],
    throughputPerSec: ['throughputPerSec', 'throughput', 'downloadBandwidthMbps', 'downloadBandwidth', 'bandwidthMbps', 'bandwidth', 'throughputMbps'],
    errorRatePercent: ['errorRatePercent', 'networkPacketLossPercent', 'packetLossPercent', 'errorRate', 'packetLoss'],
    carbonGramsPerHour: ['carbonGramsPerHour', 'carbon', 'carbonPerHour'],
  };

  for (const alias of aliases[metricKey] || [metricKey]) {
    const value = toMetricValue(stats[alias]);
    if (value !== null) return value;
  }

  return null;
}

// One metric: current number and a small line of its recent values
function MetricRow({ metric, values, color }) {
  const latest = values.length ? toMetricValue(values[values.length - 1].value) : null;
  return (
    <div className="card metric-row">
      <div>
        <p className="muted">{metric.label}</p>
        <p className="metric-big">
          {latest === null ? '-' : latest.toFixed(2)} <span className="muted">{metric.unit}</span>
        </p>
      </div>
      <div className="metric-mini">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={values}>
            <YAxis hide domain={['auto', 'auto']} />
            <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function InstancePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]); // last 20 stats readings
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Load the instance now and every 5 seconds
  async function load() {
    try {
      const result = await getInstanceHistory(id);
      setData(result);
      setError('');
      if (result.live) {
        setHistory((old) => [...old, result.live.stats].slice(-20));
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    setData(null);
    setHistory([]);
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [id]);

  // Run an action (pause or resume), then refresh
  async function runAction(action) {
    setBusy(true);
    try {
      await action(id);
      await load();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  async function handleDelete() {
    if (!window.confirm('Delete this instance? This cannot be undone.')) return;
    setBusy(true);
    try {
      await deleteInstance(id);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!data) return error ? <p className="error">{error}</p> : <p className="muted">Loading...</p>;

  const { instance, serviceName, serviceOnline, activity } = data;
  const color = SERVICES.find((s) => s.id === instance.serviceId)?.color || '#4f46e5';
  const status = data.live ? data.live.status : instance.status;

  return (
    <div>
      <div className="card instance-head">
        <div>
          <h2>{instance.name}</h2>
          <p className="muted">{resourceLabel(instance.resourceType)} on {serviceName}</p>
        </div>
        <div className="instance-actions">
          <span className={`badge ${status}`}>{STATUS_LABEL[status]}</span>
          {status === 'active' ? (
            <button className="btn btn-ghost" disabled={busy} onClick={() => runAction(pauseInstance)}>Pause</button>
          ) : (
            <button className="btn btn-primary" disabled={busy} onClick={() => runAction(resumeInstance)}>Resume</button>
          )}
          <button className="btn btn-danger" disabled={busy} onClick={handleDelete}>Delete</button>
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {!serviceOnline && <p className="banner">{serviceName} is not reachable. Showing saved details only.</p>}
      {status === 'halted' && serviceOnline && <p className="banner">This instance is paused, so its stats stay still.</p>}

      <div className="instance-grid">
        <div className="metric-stack">
          {METRICS.map((metric) => (
            <MetricRow
              key={metric.key}
              metric={metric}
              color={color}
              values={history.map((stats) => ({ value: getMetricValue(stats, metric.key) }))}
            />
          ))}
        </div>

        {/* key makes the panel restart if you open another instance */}
        <InstanceActivity key={id} instanceId={id} initialLogs={activity} />
      </div>
    </div>
  );
}

export default InstancePage;