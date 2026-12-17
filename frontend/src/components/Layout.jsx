import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">Candidature IA</div>
        <nav>
          <NavLink to="/admin" end>Tableau de bord</NavLink>
          <NavLink to="/admin/campaigns">Campagnes</NavLink>
        </nav>
        <div className="sidebar-footer">
          <div className="muted small">{user?.firstName} {user?.lastName}</div>
          <div className="muted small">{user?.email}</div>
          <button className="link" onClick={() => { logout(); nav('/login'); }}>Déconnexion</button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
