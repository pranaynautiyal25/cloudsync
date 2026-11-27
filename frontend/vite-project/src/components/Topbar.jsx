function Topbar({ name, onLogout }) {
  return (
    <header className="topbar">
      <h1 className="brand">CloudSync</h1>
      <div className="topbar-right">
        <span>Hello, {name}</span>
        <button className="btn btn-ghost" onClick={onLogout}>Log out</button>
      </div>
    </header>
  );
}

export default Topbar;