import { useState } from 'react';
import { Link } from 'react-router-dom';
import { createManual } from '../services/api';
import { SERVICES, RESOURCES } from '../constants';

function ManualCreatePage() {
  const [form, setForm] = useState({ serviceId: 1, resourceType: 'database', name: '' });
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      setCreated(await createManual({ ...form, serviceId: Number(form.serviceId) }));
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  async function copyKey() {
    await navigator.clipboard.writeText(created.apiKey);
    setCopied(true);
  }

  return (
    <div>
      <h2>Create an instance</h2>

      <form className="card form-card" onSubmit={submit}>
        <label htmlFor="serviceId">Service</label>
        <select id="serviceId" name="serviceId" value={form.serviceId} onChange={change}>
          {SERVICES.map((s) => (
            <option key={s.id} value={s.id} disabled={!s.available}>
              {s.name}{s.available ? '' : ' (coming soon)'}
            </option>
          ))}
        </select>

        <label htmlFor="resourceType">Resource type</label>
        <select id="resourceType" name="resourceType" value={form.resourceType} onChange={change}>
          {RESOURCES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>

        <label htmlFor="name">Name</label>
        <input id="name" name="name" value={form.name} onChange={change} placeholder="orders-db" required />

        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? 'Creating...' : 'Create instance'}
        </button>
      </form>

      {created && (
        <div className="key-box">
          <p><strong>{created.name}</strong> is ready.{created.apiKey ? ' Copy this key and use it in your code.' : ''}</p>
          {created.apiKey && <code>{created.apiKey}</code>}
          <div className="key-actions">
            {created.apiKey && <button className="btn btn-primary btn-small" onClick={copyKey}>{copied ? 'Copied' : 'Copy'}</button>}
            <Link className="btn btn-ghost btn-small" to={`/dashboard/instances/${created.instanceId}`}>
              Open instance
            </Link>
          </div>
          {created.apiKey && <p className="muted">This key is shown only once.</p>}
        </div>
      )}
    </div>
  );
}

export default ManualCreatePage;
