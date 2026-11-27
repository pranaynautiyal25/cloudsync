import { NavLink } from 'react-router-dom';

const LINKS = [
  { to: '/dashboard', label: 'Objects', end: true },
  { to: '/dashboard/create/manual', label: 'Create Object for testing' },
  { to: '/dashboard/create/automated', label: 'Create automated' },
  { to: '/dashboard/compare', label: 'Compare stats' },
];

// NavLink adds the class "active" to the current page by itself
function Sidebar() {
  return (
    <nav className="sidebar">
      {LINKS.map((link) => (
        <NavLink key={link.to} to={link.to} end={link.end} className="sidebar-link">
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default Sidebar;