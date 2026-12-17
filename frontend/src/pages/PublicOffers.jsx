import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

export default function PublicOffers() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/public/campaigns')
      .then((r) => setItems(r.data || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="public-shell">
      <header className="public-header">
        <div className="container public-header-inner">
          <div>
            <div className="brand brand-dark">Candidature</div>
            <div className="muted small">Plateforme de recrutement</div>
          </div>
          <Link className="btn" to="/admin">Espace RH</Link>
        </div>
      </header>

      <main className="container">
        <section className="hero card">
          <p className="eyebrow">Offres ouvertes</p>
          <h1>Trouvez le poste qui vous correspond</h1>
          <p className="muted">Consultez les offres disponibles et déposez votre candidature en ligne.</p>
        </section>

        {loading && <p>Chargement des offres...</p>}
        {error && <div className="error">{error}</div>}

        {!loading && !error && items.length === 0 && (
          <div className="card">
            <h3>Aucune offre disponible pour le moment</h3>
            <p className="muted">Les offres publiées par l’équipe RH apparaîtront ici automatiquement.</p>
          </div>
        )}

        <div className="offers-grid">
          {items.map((c) => (
            <article className="card offer-card" key={c.id}>
              <div className="muted small">{c.company?.name || 'Entreprise'}</div>
              <h3>{c.title}</h3>
              <p className="muted">{(c.description || '').slice(0, 160)}{(c.description || '').length > 160 ? '…' : ''}</p>
              <div className="offer-meta">
                <span>{c.location || 'Lieu non précisé'}</span>
                <span>{c.contractType || 'Contrat'}</span>
              </div>
              <Link className="btn primary" to={`/apply/${c.id}`}>Voir l'offre & postuler</Link>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
}
