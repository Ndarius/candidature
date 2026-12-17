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
  const [submitted, setSubmitted] = useState(false);
  const [formKey, setFormKey] = useState(0);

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
      setMsg('Candidature envoyée avec succès. Nous avons bien reçu votre dossier.');
      setForm({ firstName: '', lastName: '', email: '', phone: '', address: '' });
      setFiles({ cv: null, coverLetter: null, diplomas: null, certificates: null });
      setFormKey((k) => k + 1);
      setSubmitted(true);
    } catch (e2) { setErr(e2.message); }
    finally { setLoading(false); }
  };

  if (err && !campaign) return <div className="container"><div className="error">{err}</div><a href="/">Retour aux offres</a></div>;
  if (!campaign) return <div className="loading-screen"><span className="loader" />Chargement de l’offre…</div>;

  return (
    <div className="apply-shell">
      <header className="apply-top wrap">
        <a className="wordmark" href="/"><span className="brand-mark">T</span><span>talents<span className="wordmark-dot">.</span></span></a>
        <a href="/#offres">← Toutes les offres</a>
      </header>
      <div className="wrap apply-layout">
        <section className="apply-intro">
          <div className="eyebrow"><span className="eyebrow-dot" /> NOUVELLE OPPORTUNITÉ</div>
          <h1>{campaign.title}</h1>
          <p className="apply-company">{campaign.company?.name}</p>
          <p>{campaign.description}</p>
          {campaign.missions && <><h3>Missions</h3><p className="pre-wrap">{campaign.missions}</p></>}
          {campaign.qualifications && <><h3>Profil recherché</h3><p className="pre-wrap">{campaign.qualifications}</p></>}
          <div className="apply-details">⌖ &nbsp;{campaign.location || 'Lieu à préciser'}<br />◷ &nbsp;{campaign.contractType || 'Type de contrat à préciser'}<br />✳ &nbsp;{campaign.experienceLevel || 'Tous niveaux d’expérience'}</div>
        </section>
        <section className="apply-form-card">
          {!submitted ? (
            <>
              <h2>À vous de jouer.</h2>
              <p>Quelques informations pour faire connaissance.</p>
              {err && <div className="error">{err}</div>}
              <form className="form" onSubmit={submit} key={formKey}>
                <div className="grid2">
                  <label>Prénom *<input value={form.firstName} onChange={set('firstName')} required autoComplete="given-name" /></label>
                  <label>Nom *<input value={form.lastName} onChange={set('lastName')} required autoComplete="family-name" /></label>
                </div>
                <div className="grid2">
                  <label>Email *<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
                  <label>Téléphone<input value={form.phone} onChange={set('phone')} autoComplete="tel" /></label>
                </div>
                <label>Ville / localisation<input value={form.address} onChange={set('address')} autoComplete="address-level2" /></label>
                <label>Votre CV *<input type="file" accept=".pdf,.doc,.docx" onChange={setFile('cv')} required /></label>
                <label>Lettre de motivation<input type="file" accept=".pdf,.doc,.docx" onChange={setFile('coverLetter')} /></label>
                <label>Diplômes<input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={setFile('diplomas')} /></label>
                <label>Certificats / attestations<input type="file" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg" onChange={setFile('certificates')} /></label>
                <button className="button-submit" disabled={loading}>{loading ? 'Envoi en cours…' : 'Envoyer ma candidature  →'}</button>
                <small className="muted">Vos informations sont utilisées uniquement dans le cadre du recrutement.</small>
              </form>
            </>
          ) : (
            <div className="submit-success">
              <div className="success-check" aria-hidden="true">
                <svg viewBox="0 0 52 52" className="success-check-svg">
                  <circle className="success-check-circle" cx="26" cy="26" r="25" fill="none" />
                  <path className="success-check-mark" fill="none" d="M14 27 l8 8 l16 -18" />
                </svg>
              </div>
              <h2>Candidature envoyée</h2>
              <p className="muted">{msg}</p>
              <button className="button-submit" onClick={() => { setSubmitted(false); setMsg(''); setErr(''); }}>Soumettre une autre candidature</button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
