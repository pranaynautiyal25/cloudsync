import { useEffect, useMemo, useState } from 'react';
import { createAgentic, getStats, streamAgentic, getUser } from '../services/api';
import { RESOURCES, PRIORITIES } from '../constants';

const SERVICE_NAMES = {
  1: 'Ideal Provider',
  2: 'CloudFlare',
  3: 'Google Cloud',
};

const METRIC_KEYS = {
  availability: ['availabilityPercent', 'availability', 'utilizationPercent'],
  latency: ['latencyMs', 'loadedLatencyMs', 'latency'],
  errorRate: ['errorRatePercent', 'networkPacketLossPercent', 'packetLossPercent', 'errorRate', 'packetLoss'],
  throughput: ['throughputPerSec', 'throughput', 'downloadBandwidthMbps', 'downloadBandwidth', 'bandwidthMbps', 'bandwidth', 'throughputMbps'],
  carbon: ['carbonGramsPerHour', 'carbon', 'carbonPerHour'],
};

function getMetricValue(stats, resourceKey, field) {
  const resourceStats = stats?.[resourceKey];
  if (!resourceStats) return 0;

  for (const alias of METRIC_KEYS[field] || [field]) {
    const value = resourceStats[alias];
    if (value !== null && value !== undefined && value !== '') return Number(value);
  }

  return 0;
}

function resourceLabel(key) {
  return RESOURCES.find((r) => r.key === key)?.label || key;
}

function formatMetricValue(metric, value) {
  if (metric === 'availability' || metric === 'errorRate') return `${value.toFixed(2)}%`;
  if (metric === 'latency') return `${value.toFixed(2)} ms`;
  if (metric === 'throughput') return `${value.toFixed(2)} req/s`;
  if (metric === 'carbon') return `${value.toFixed(2)} g CO2/h`;
  return String(value);
}

function summarizeEventPayload(eventName, payload) {
  if (!payload) return eventName;

  if (typeof payload === 'string') return payload;

  if (payload.message && payload.provider && payload.reason) {
    return `Provider ${payload.provider}: ${payload.reason}${payload.comparison ? ` | Comparison: ${JSON.stringify(payload.comparison)}` : ''}`;
  }

  if (payload.message && payload.resource && payload.provider) {
    return `${payload.message}${payload.instance ? ` | Instance: ${JSON.stringify(payload.instance)}` : ''}`;
  }

  if (payload.message) {
    const details = { ...payload };
    delete details.message;
    return details && Object.keys(details).length ? `${payload.message} | ${JSON.stringify(details)}` : payload.message;
  }

  if (payload.reason) {
    return `${payload.reason}${payload.provider ? ` | Provider: ${payload.provider}` : ''}${payload.comparison ? ` | Comparison: ${JSON.stringify(payload.comparison)}` : ''}`;
  }

  if (payload.provider) {
    return `${eventName}: ${payload.provider}${payload.instance ? ` | Instance: ${JSON.stringify(payload.instance)}` : ''}`;
  }

  return JSON.stringify(payload, null, 2);
}

function AutomatedCreatePage() {
  const [selectedType, setSelectedType] = useState('database');
  const [instanceName, setInstanceName] = useState('');
  const [priorities, setPriorities] = useState(PRIORITIES);
  const [stats, setStats] = useState({ 1: null, 2: null, 3: null, online: { 1: false, 2: false, 3: false } });
  const [agenticEvents, setAgenticEvents] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadStats() {
      try {
        const data = await getStats();
        if (active) {
          setStats(data || { 1: null, 2: null, 3: null, online: { 1: false, 2: false, 3: false } });
          setError('');
        }
      } catch (err) {
        if (active) setError(err.message);
      }
    }

    loadStats();
    const timer = setInterval(loadStats, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const resourcePayload = useMemo(() => {
    const values = {};

    for (const serviceId of [1, 2, 3]) {
      const serviceName = SERVICE_NAMES[serviceId] || `Service ${serviceId}`;
      values[serviceName] = {
        availability: getMetricValue(stats[serviceId], selectedType, 'availability'),
        latency: getMetricValue(stats[serviceId], selectedType, 'latency'),
        errorRate: getMetricValue(stats[serviceId], selectedType, 'errorRate'),
        throughput: getMetricValue(stats[serviceId], selectedType, 'throughput'),
        carbon: getMetricValue(stats[serviceId], selectedType, 'carbon'),
      };
    }

    return { [selectedType]: values };
  }, [selectedType, stats]);

  function move(index, step) {
    const target = index + step;
    if (target < 0 || target >= priorities.length) return;
    const copy = [...priorities];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setPriorities(copy);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setResult(null);

    const safeInstanceName = (instanceName || '').trim();
    if (!safeInstanceName) {
      setError('Please enter a name for the instance before creating it.');
      setSubmitting(false);
      return;
    }

    const priorityWeights = Object.fromEntries(
      priorities.map((label, index) => [label.toLowerCase(), priorities.length - index])
    );

    const payload = {
      user_id: getUser()?.userId,
      resource_type: selectedType,
      instance_name: safeInstanceName,
      priorities: priorityWeights,
      captured_stats: {
        service1: stats[1]?.[selectedType] || {},
        service2: stats[2]?.[selectedType] || {},
        service3: stats[3]?.[selectedType] || {},
      },
    };
    const prioritySummary = priorities.join(', ');
    const eventList = [
      { type: 'step', message: `Resource selected: ${resourceLabel(selectedType)}` },
      { type: 'step', message: `Metric priority order: ${prioritySummary}` },
      ...Object.entries(resourcePayload[selectedType]).map(([serviceName, values]) => ({
        type: 'metric',
        message: `${serviceName}: ${Object.entries(values).map(([metric, value]) => `${metric}=${formatMetricValue(metric, value)}`).join(', ')}`,
      })),
      { type: 'info', message: 'Sending selected resource metrics to the backend agentic route...' },
    ];

    setAgenticEvents(eventList);

    try {
      setSubmitting(true);
      await streamAgentic(payload, ({ event, payload: data }) => {
        const message = summarizeEventPayload(event, data);
        setAgenticEvents((old) => [
          ...old,
          {
            type: event === 'error' ? 'error' : event === 'recommendation' || event === 'creation_success' ? 'live' : 'step',
            message,
          },
        ]);

        if (data?.instance || data?.status === 'success') {
          setResult(data);
        }
      });
    } catch (err) {
      setError(err.message);
      setAgenticEvents((old) => [
        ...old,
        { type: 'error', message: err.message },
      ]);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="automated-page">
      <h2>Create automated</h2>

      <div className="automated-layout">
        <form className="card form-card" onSubmit={submit}>
          <label htmlFor="instanceName">Instance name</label>
          <input
            id="instanceName"
            type="text"
            value={instanceName}
            onChange={(e) => setInstanceName(e.target.value)}
            placeholder="e.g. cloudsync-db-prod"
            className="input"
          />

          <label>Resource type</label>
          <div className="checks single-select">
            {RESOURCES.map((r) => (
              <label key={r.key} className={`check ${selectedType === r.key ? 'selected' : ''}`}>
                <input type="radio" name="resourceType" checked={selectedType === r.key} onChange={() => setSelectedType(r.key)} />
                {r.label}
              </label>
            ))}
          </div>

          <label>Priorities (most important first)</label>
          <ol className="priorities">
            {priorities.map((p, i) => (
              <li key={p}>
                <span>{p}</span>
                <span>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => move(i, -1)} disabled={i === 0}>Up</button>
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => move(i, 1)} disabled={i === priorities.length - 1}>Down</button>
                </span>
              </li>
            ))}
          </ol>

          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create'}
          </button>
        </form>

        <aside className="card automated-panel">
          <div className="automated-panel-head">
            <h3>Agentic event log</h3>
          </div>

          <div className="agentic-log-list">
            {agenticEvents.length === 0 ? (
              <div className="agentic-empty">No event log yet. Click Create to start the agentic flow.</div>
            ) : (
              [...agenticEvents].reverse().map((event, index) => (
                <div key={`${event.message}-${index}`} className={`agentic-event ${event.type}`}>
                  <span className="agentic-event-tag">{event.type}</span>
                  <span>{event.message}</span>
                </div>
              ))
            )}
          </div>

          <div className="agentic-live-output">
            <h4>Live output</h4>
            <pre>{result?.message || 'Waiting for agentic API output...'}</pre>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default AutomatedCreatePage;
