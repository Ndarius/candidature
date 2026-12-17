import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/dashboard/summary').then((r) => setData(r.data)).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="error">{error}</div>;
  if (!data) return <p>Chargement...</p>;

  const s = data.stats;
  const cards = [
    ['Campagnes actives', s.activeCampaigns],
    ['Candidatures totales', s.totalApplications],
    ['Dossiers analysés', s.analyzed],
    ['En attente', s.pending],
    ['Présélectionnés', s.preselected],
    ['Convocations envoyées', s.convocationsSent],
    ['Échecs email', s.emailFailures],
  ];

  return (
    <div>
      <div className="page-header">
        <div><h2>Vue d’ensemble</h2><p>Suivez l’activité de vos recrutements en un coup d’œil.</p></div>
        <Link className="btn primary" to="/rh/campaigns">Gérer les campagnes</Link>
      </div>
      <div className="stats-grid">
        {cards.map(([label, value]) => (
          <div className="card stat" key={label}>
            <div className="stat-value">{value}</div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>
      <h3>Campagnes récentes</h3>
      <div className="card">
        <table className="table">
          <thead><tr><th>Titre</th><th>Statut</th><th>Candidatures</th><th>Automatisation</th></tr></thead>
          <tbody>
            {data.recentCampaigns.map((c) => (
              <tr key={c.id}>
                <td><Link to={`/campaigns/${c.id}`}>{c.title}</Link></td>
                <td><span className="badge">{c.status}</span></td>
                <td>{c._count.applications}</td>
                <td>{c.automationSetting ? `${c.automationSetting.mode} / ${c.automationSetting.status}` : '—'}</td>
              </tr>
            ))}
            {data.recentCampaigns.length === 0 && <tr><td colSpan="4" className="muted">Aucune campagne.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
