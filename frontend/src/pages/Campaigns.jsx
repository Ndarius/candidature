import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

const empty = { title: '', description: '', missions: '', location: '', contractType: '', experienceLevel: '' };

export default function Campaigns() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);

  const load = () => api('/campaigns').then((r) => setItems(r.data)).catch((e) => setError(e.message));
  useEffect(load, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api('/campaigns', { method: 'POST', body: form });
      setForm(empty);
      setShow(false);
      load();
    } catch (err) { setError(err.message); }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div>
      <div className="page-header">
        <h2>Campagnes de recrutement</h2>
        <button className="primary" onClick={() => setShow(!show)}>{show ? 'Fermer' : 'Nouvelle campagne'}</button>
      </div>
      {error && <div className="error">{error}</div>}
      {show && (
        <form className="card form" onSubmit={submit}>
          <label>Intitulé du poste*<input value={form.title} onChange={set('title')} required /></label>
          <label>Description<textarea value={form.description} onChange={set('description')} /></label>
          <label>Missions<textarea value={form.missions} onChange={set('missions')} /></label>
          <div className="grid2">
            <label>Localisation<input value={form.location} onChange={set('location')} /></label>
            <label>Type de contrat<input value={form.contractType} onChange={set('contractType')} /></label>
          </div>
          <label>Niveau d'expérience<input value={form.experienceLevel} onChange={set('experienceLevel')} /></label>
          <button className="primary" type="submit">Créer (brouillon)</button>
        </form>
      )}
      <div className="card">
        <table className="table">
          <thead><tr><th>Titre</th><th>Statut</th><th>Candidatures</th><th>Critères</th><th></th></tr></thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id}>
                <td>{c.title}</td>
                <td><span className="badge">{c.status}</span></td>
                <td>{c._count?.applications ?? 0}</td>
                <td>{c._count?.criteria ?? 0}</td>
                <td><Link to={`/admin/campaigns/${c.id}`}>Ouvrir</Link></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan="5" className="muted">Aucune campagne.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
