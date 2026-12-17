import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">Talents RH</div>
        <nav aria-label="Navigation de l’espace RH">
          <NavLink to="/rh" end>Vue d’ensemble</NavLink>
          <NavLink to="/rh/campaigns">Campagnes</NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="staff-user">{user?.firstName} {user?.lastName}</div>
          <div className="muted small">{user?.email}</div>
          <button className="link" onClick={() => { logout(); nav('/'); }}>Déconnexion</button>
        </div>
      </aside>
      <main className="main"><Outlet /></main>
    </div>
  );
}
