import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Login() {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '', firstName: '', lastName: '', companyName: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await register(form);
      nav('/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <h1>Recrutement IA</h1>
        <p className="muted">Plateforme de présélection et convocation des candidats</p>
        <div className="tabs">
          <button className={mode==='login'?'active':''} onClick={() => setMode('login')}>Connexion</button>
          <button className={mode==='register'?'active':''} onClick={() => setMode('register')}>Créer un compte</button>
        </div>
        <form onSubmit={onSubmit} className="form">
          {mode === 'register' && (
            <>
              <label>Prénom<input value={form.firstName} onChange={set('firstName')} required /></label>
              <label>Nom<input value={form.lastName} onChange={set('lastName')} required /></label>
              <label>Entreprise<input value={form.companyName} onChange={set('companyName')} /></label>
            </>
          )}
          <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
          <label>Mot de passe<input type="password" value={form.password} onChange={set('password')} required /></label>
          {error && <div className="error">{error}</div>}
          <button className="primary" disabled={loading}>{loading ? '...' : (mode === 'login' ? 'Se connecter' : 'Créer le compte')}</button>
        </form>
      </div>
    </div>
  );
}
