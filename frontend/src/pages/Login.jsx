import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Login() {
  const { user, loading: authLoading, login, register } = useAuth();
  const nav = useNavigate();

  useEffect(() => {
    if (!authLoading && user) nav('/admin', { replace: true });
  }, [user, authLoading, nav]);
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '', companyName: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try { if (mode === 'login') await login(form.email, form.password); else await register(form); nav('/rh'); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="auth-page">
      <section className="auth-brand-panel">
        <Link className="wordmark" to="/" style={{ color: 'white' }}><span className="brand-mark">T</span><span>talents<span className="wordmark-dot">.</span></span></Link>
        <div className="auth-pitch"><div className="eyebrow eyebrow-light">VOTRE ESPACE RECRUTEMENT</div><h2>Les bonnes rencontres<br />font les belles <em>équipes.</em></h2><p>Pilotez vos campagnes, découvrez les talents et faites avancer vos recrutements depuis un seul espace.</p></div>
        <Link to="/" className="auth-back">← Retour au site public</Link>
      </section>
      <section className="card auth-card">
        <h1>{mode === 'login' ? 'Ravi de vous revoir.' : 'Bienvenue dans l’équipe.'}</h1>
        <p className="muted">{mode === 'login' ? 'Connectez-vous à votre espace de recrutement.' : 'Créez votre espace pour commencer à recruter.'}</p>
        <div className="tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Connexion</button>
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>Créer un compte</button>
        </div>
        <form onSubmit={onSubmit} className="form">
          {mode === 'register' && <>
            <label>Prénom<input value={form.firstName} onChange={set('firstName')} required autoComplete="given-name" /></label>
            <label>Nom<input value={form.lastName} onChange={set('lastName')} required autoComplete="family-name" /></label>
            <label>Entreprise<input value={form.companyName} onChange={set('companyName')} autoComplete="organization" /></label>
          </>}
          <label>Email professionnel<input type="email" value={form.email} onChange={set('email')} required autoComplete="email" /></label>
          <label>Mot de passe<input type="password" value={form.password} onChange={set('password')} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
          {error && <div className="error">{error}</div>}
          <button className="button-submit" disabled={loading}>{loading ? 'Connexion…' : mode === 'login' ? 'Se connecter  →' : 'Créer mon compte  →'}</button>
        </form>
      </section>
    </div>
  );
}
