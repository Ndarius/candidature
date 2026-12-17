import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';

export default function PublicApply() {
  const { id } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', address: '' });
  const [files, setFiles] = useState({ cv: null, coverLetter: null, diplomas: null, certificates: null });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { api(`/public/campaigns/${id}`).then(r => setCampaign(r.data)).catch(e => setErr(e.message)); }, [id]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setFile = (k) => (e) => setFiles({ ...files, [k]: e.target.files });

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setMsg(''); setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (files.cv?.[0]) fd.append('cv', files.cv[0]);
      if (files.coverLetter?.[0]) fd.append('coverLetter', files.coverLetter[0]);
      if (files.diplomas) Array.from(files.diplomas).forEach(f => fd.append('diplomas', f));
      if (files.certificates) Array.from(files.certificates).forEach(f => fd.append('certificates', f));
      await api(`/public/campaigns/${id}/apply`, { method: 'POST', body: fd, isForm: true });
      setMsg('Candidature envoyée avec succès. Un accusé de réception sera envoyé par email (si configuré).');
      setForm({ firstName: '', lastName: '', email: '', phone: '', address: '' });
    } catch (e2) { setErr(e2.message); }
    finally { setLoading(false); }
  };

  if (err && !campaign) return <div className="container"><div className="error">{err}</div></div>;
  if (!campaign) return <div className="container"><p>Chargement...</p></div>;

  return (
    <div className="container">
      <div className="card" style={{marginTop:24}}>
        <p className="muted">{campaign.company?.name}</p>
        <h1>{campaign.title}</h1>
        <p>{campaign.description}</p>
        {campaign.missions && <><h3>Missions</h3><p style={{whiteSpace:'pre-wrap'}}>{campaign.missions}</p></>}
        {campaign.qualifications && <><h3>Qualifications</h3><p style={{whiteSpace:'pre-wrap'}}>{campaign.qualifications}</p></>}
        <p className="muted">Lieu: {campaign.location || '—'} | Contrat: {campaign.contractType || '—'} | Expérience: {campaign.experienceLevel || '—'}</p>
      </div>

      <div className="card">
        <h2>Postuler</h2>
        {msg && <div className="success">{msg}</div>}
        {err && <div className="error">{err}</div>}
        <form className="form" onSubmit={submit}>
          <div className="grid2">
            <label>Prénom*<input value={form.firstName} onChange={set('firstName')} required /></label>
            <label>Nom*<input value={form.lastName} onChange={set('lastName')} required /></label>
          </div>
          <div className="grid2">
            <label>Email*<input type="email" value={form.email} onChange={set('email')} required /></label>
            <label>Téléphone<input value={form.phone} onChange={set('phone')} /></label>
          </div>
          <label>Adresse / Localisation<input value={form.address} onChange={set('address')} /></label>
          <label>CV (PDF/DOCX)*<input type="file" accept=".pdf,.doc,.docx" onChange={setFile('cv')} required /></label>
          <label>Lettre de motivation<input type="file" accept=".pdf,.doc,.docx" onChange={setFile('coverLetter')} /></label>
          <label>Diplômes<input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={setFile('diplomas')} /></label>
          <label>Certificats / Attestations<input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={setFile('certificates')} /></label>
          <button className="primary" disabled={loading}>{loading ? 'Envoi...' : 'Soumettre ma candidature'}</button>
        </form>
      </div>
    </div>
  );
}
