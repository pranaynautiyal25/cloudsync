import { Link } from 'react-router-dom';

function LandingPage() {
  return (
    <div className="landing">
      <h1>CloudSync</h1>
      <p className="landing-lead">
        Create mock cloud resources on three cloud services, then watch their live stats and logs in one place.
      </p>

      <div className="landing-actions">
        <Link className="btn btn-primary" to="/login">Log in</Link>
        <Link className="btn btn-ghost" to="/signup">Sign up</Link>
      </div>

      <div className="landing-points">
        <div className="card"><h3>Create</h3><p>Databases, load balancers, blob storage and compute, by hand or with a prompt.</p></div>
        <div className="card"><h3>Watch</h3><p>Live metrics and logs, updated every 5 seconds.</p></div>
        <div className="card"><h3>Compare</h3><p>See how the services stack up on latency, errors and carbon.</p></div>
      </div>
    </div>
  );
}

export default LandingPage;