import { useEffect, useState } from 'react';
import { BarChart, Bar, Cell, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useAdditional } from '../context/AdditionalContext.jsx';
import { streamUrl } from '../services/api';
import { SERVICES, RESOURCES, METRICS, resourceLabel } from '../constants';

// One metric: numbers for each service, a bar chart and a line chart
function CompareCard({ metric, resource, latest, history, onAdd }) {
  const valueOf = (data, serviceId) => {
    const stats = data?.[serviceId]?.[resource];
    if (!stats) return null;

    const aliases = {
      availabilityPercent: ['availabilityPercent', 'availability', 'utilizationPercent'],
      latencyMs: ['latencyMs', 'loadedLatencyMs', 'latency'],
      throughputPerSec: ['throughputPerSec', 'throughput', 'downloadBandwidthMbps', 'downloadBandwidth', 'bandwidthMbps', 'bandwidth', 'throughputMbps'],
      errorRatePercent: ['errorRatePercent', 'networkPacketLossPercent', 'packetLossPercent', 'errorRate', 'packetLoss'],
      carbonGramsPerHour: ['carbonGramsPerHour', 'carbon', 'carbonPerHour'],
    };

    for (const alias of aliases[metric.key] || [metric.key]) {
      const value = stats[alias];
      if (value !== null && value !== undefined && value !== '') return Number(value);
    }

    return null;
  };

  const barData = SERVICES.map((s) => ({ name: s.name, value: valueOf(latest, s.id), color: s.color }));
  const lineData = history.map((point) => ({
    time: point.time,
    ...Object.fromEntries(SERVICES.map((s) => [String(s.id), valueOf(point.data, s.id)])),
  }));

  const addContext = () => {
    const providerSummary = SERVICES.map((s) => {
      const value = valueOf(latest, s.id);
      return `${s.name}: ${value === null ? 'n/a' : `${value.toFixed(2)} ${metric.unit}`}`;
    }).join(' • ');

    onAdd({
      type: 'metric',
      label: `${resourceLabel(resource)} · ${metric.label}`,
      details: `${resourceLabel(resource)} ${metric.label} across providers: ${providerSummary}`,
    });
  };

  return (
    <div className="card compare-card" onClick={addContext} role="button" tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          addContext();
        }
      }}>
      <h3>{metric.label}</h3>

      <ul className="compare-numbers">
        {SERVICES.map((s) => {
          const online = latest?.online?.[s.id];
          const value = valueOf(latest, s.id);
          return (
            <li key={s.id}>
              <span className="dot" style={{ background: s.color }} />
              <span>{s.name}</span>
              <strong>{value === null ? '-' : `${value.toFixed(2)} ${metric.unit}`}</strong>
              {!online && <em className="offline">offline</em>}
            </li>
          );
        })}
      </ul>

      <div className="compare-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={barData}>
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis width={44} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="value" isAnimationActive={false}>
              {barData.map((d) => <Cell key={d.name} fill={d.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="compare-chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={lineData}>
            <XAxis dataKey="time" hide />
            <YAxis width={44} tick={{ fontSize: 11 }} domain={['auto', 'auto']} />
            <Tooltip />
            {SERVICES.map((s) => (
              <Line key={s.id} type="monotone" dataKey={String(s.id)} name={s.name}
                stroke={s.color} strokeWidth={2} dot={false} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function StatsComparisonPage() {
  const [resource, setResource] = useState('database');
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]); // last 20 updates
  const [connected, setConnected] = useState(false);
  const { addAdditional } = useAdditional();

  // Live stats of all services (closed when leaving the page)
  useEffect(() => {
    const source = new EventSource(streamUrl('/api/stats/stream'));
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.addEventListener('stats', (event) => {
      const data = JSON.parse(event.data);
      setLatest(data);
      setHistory((old) => [...old, { time: new Date().toLocaleTimeString(), data }].slice(-20));
    });
    return () => source.close();
  }, []);

  return (
    <div>
      <div className="page-head">
        <h2>Compare stats</h2>
        <span className={connected ? 'badge active' : 'badge halted'}>{connected ? 'Live' : 'Disconnected'}</span>
      </div>

      <div className="tabs">
        {RESOURCES.map((r) => (
          <button key={r.key} className={r.key === resource ? 'tab active' : 'tab'} onClick={() => setResource(r.key)}>
            {r.label}
          </button>
        ))}
      </div>

      {!latest ? (
        <p className="muted">Waiting for data...</p>
      ) : (
        <div className="compare-grid">
          {METRICS.map((metric) => (
            <CompareCard key={metric.key} metric={metric} resource={resource} latest={latest} history={history} onAdd={addAdditional} />
          ))}
        </div>
      )}
    </div>
  );
}

export default StatsComparisonPage;