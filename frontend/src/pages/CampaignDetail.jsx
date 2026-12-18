import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';

export default function CampaignDetail() {
  const { id } = useParams();
  const [campaign, setCampaign] = useState(null);
  const [applications, setApplications] = useState([]);
  const [results, setResults] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Forms
  const [reqForm, setReqForm] = useState({ requiredSkills: '', desiredSkills: '', requiredEducation: '', minExperienceYears: 0, languages: '' });
  const [criteriaText, setCriteriaText] = useState('[\n  {"name":"Compétences techniques","weight":30,"isMandatory":true,"minScore":50},\n  {"name":"Expérience professionnelle","weight":25,"isMandatory":false},\n  {"name":"Formation académique","weight":20,"isMandatory":false},\n  {"name":"Certifications","weight":10,"isMandatory":false},\n  {"name":"Compétences complémentaires","weight":15,"isMandatory":false}\n]');
  const [automation, setAutomation] = useState({ mode: 'MANUAL', maxCandidates: 5, minScore: 0, requireValidation: true, autoSendConvocations: false, interviewDate: '', interviewTime: '', interviewLocation: '' });
  const [template, setTemplate] = useState({ name: 'Convocation entretien', subject: 'Convocation à un entretien - {{poste}}', body: 'Bonjour {{prenom}} {{nom}},\n\nSuite à l\'étude de votre candidature au poste de {{poste}}, nous avons le plaisir de vous inviter à un entretien.\n\nDate : {{date_entretien}}\nHeure : {{heure_entretien}}\nLieu : {{lieu_entretien}}\n\nCordialement,\n{{nom_entreprise}}', type: 'CONVOCATION' });
  const [interview, setInterview] = useState({ date: '', time: '', location: '' });
  const [templateId, setTemplateId] = useState('');
  const [templates, setTemplates] = useState([]);

  const load = async () => {
    try {
      const c = await api(`/campaigns/${id}`);
      setCampaign(c.data);
      const jr = c.data.jobRequirements;
      if (jr) setReqForm({
        requiredSkills: (jr.requiredSkills||[]).join(', '),
        desiredSkills: (jr.desiredSkills||[]).join(', '),
        requiredEducation: (jr.requiredEducation||[]).join(', '),
        minExperienceYears: jr.minExperienceYears ?? 0,
        languages: (jr.languages||[]).join(', '),
      });
      if (c.data.criteria?.length) setCriteriaText(JSON.stringify(c.data.criteria.map(({name,description,weight,isMandatory,minScore,order,config})=>({name,description,weight,isMandatory,minScore,order,config})), null, 2));
      if (c.data.automationSetting) setAutomation({ ...c.data.automationSetting });
      const apps = await api(`/campaigns/${id}/applications`);
      setApplications(apps.data);
    } catch (e) { setErr(e.message); }
  };

  const loadResults = async () => {
    try { const r = await api(`/campaigns/${id}/results`); setResults(r.data); } catch (e) { setErr(e.message); }
  };

  const loadTemplates = async () => {
    try {
      const r = await api(`/campaigns/${id}/email-templates`);
      const list = r.data || [];
      setTemplates(list);
      if (!templateId && list.length) setTemplateId(list[0].id);
    } catch (e) { /* ignore */ }
  };

  useEffect(() => { load(); loadTemplates(); }, [id]);

  const act = (fn) => async () => { setErr(''); setMsg(''); try { await fn(); await load(); } catch (e) { setErr(e.message); } };
  const saveReq = act(async () => {
    const payload = {
      requiredSkills: reqForm.requiredSkills.split(',').map(s=>s.trim()).filter(Boolean),
      desiredSkills: reqForm.desiredSkills.split(',').map(s=>s.trim()).filter(Boolean),
      requiredEducation: reqForm.requiredEducation.split(',').map(s=>s.trim()).filter(Boolean),
      minExperienceYears: Number(reqForm.minExperienceYears) || 0,
      languages: reqForm.languages.split(',').map(s=>s.trim()).filter(Boolean),
    };
    await api(`/campaigns/${id}/job-requirements`, { method: 'PUT', body: payload });
    setMsg('Profil de poste enregistré.');
  });
  const saveCriteria = act(async () => {
    const criteria = JSON.parse(criteriaText);
    await api(`/campaigns/${id}/criteria`, { method: 'PUT', body: { criteria } });
    setMsg('Critères enregistrés.');
  });
  const publish = act(async () => { await api(`/campaigns/${id}/publish`, { method: 'POST' }); setMsg('Campagne publiée.'); });
  const archive = act(async () => { await api(`/campaigns/${id}/archive`, { method: 'POST' }); setMsg('Campagne archivée.'); });
  const closeCampaign = act(async () => {
    if (!confirm('Fermer cette campagne maintenant ? L\'IA lancera l\'analyse automatiquement.')) return;
    const r = await api(`/campaigns/${id}/close`, { method: 'POST', body: { analyzeNow: true } });
    const d = r.data || {};
    if (d.analysis) setMsg(`Campagne fermée et analysée. Présélectionnés: ${d.analysis.shortlisted}/${d.analysis.totalApplications}`);
    else if (d.analysisError) setMsg(`Campagne fermée, mais analyse non lancée: ${d.analysisError}`);
    else setMsg('Campagne fermée.');
    await loadResults();
  });
  const applyDefaults = act(async () => {
    await api(`/campaigns/${id}/apply-defaults`, { method: 'POST' });
    setMsg('Modèle par défaut appliqué (profil + critères + automatisation). Vous pouvez les modifier avant publication.');
  });
  const saveAutomation = act(async () => {
    const body = { ...automation, maxCandidates: Number(automation.maxCandidates), minScore: automation.minScore === '' ? null : Number(automation.minScore) };
    await api(`/campaigns/${id}/automation`, { method: 'PUT', body });
    setMsg('Automatisation enregistrée.');
  });
  const runAnalysis = act(async () => { const r = await api(`/campaigns/${id}/analyze`, { method: 'POST', body: { force: false } }); setMsg(`Analyse terminée. Présélectionnés: ${r.data.shortlisted}/${r.data.totalApplications}`); await loadResults(); });
  const createTemplate = act(async () => { const r = await api(`/campaigns/${id}/email-templates`, { method: 'POST', body: template }); setTemplateId(r.data.id); setMsg('Modèle email créé.'); await loadTemplates(); });
  const validateShortlist = act(async () => {
    if (!results?.shortlist?.id) return setErr('Aucune shortlist à valider. Chargez les résultats.');
    await api(`/shortlists/${results.shortlist.id}/validate`, { method: 'POST', body: {} });
    setMsg('Shortlist validée.');
    await loadResults();
  });
  const sendConvocations = act(async () => {
    let tid = templateId;
    if (!tid && templates.length) tid = templates[0].id;
    if (!tid) return setErr('Créez d\'abord un modèle email (ou sélectionnez-en un).');
    const r = await api(`/campaigns/${id}/convocations/send`, { method: 'POST', body: { templateId: tid, interview } });
    setMsg(`Convocations traitées: ${r.data.results.length}`);
    await loadResults();
  });

  if (!campaign) {
    return (
      <div>
        <div className="page-header"><h2>Campagne</h2><Link className="btn" to="/rh/campaigns">Retour</Link></div>
        {err ? <div className="error">{err} <button onClick={load} style={{marginLeft:8}}>Réessayer</button></div> : <p>Chargement...</p>}
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>{campaign.title}</h2>
          <p className="muted">Statut: <span className="badge">{campaign.status}</span> — Candidatures: {campaign._count?.applications ?? 0}</p>
        </div>
        <div className="actions">
          <button onClick={publish} disabled={campaign.status !== 'DRAFT'}>Publier</button>
          {(campaign.status === 'PUBLISHED' || campaign.status === 'OPEN') && <button onClick={closeCampaign}>Fermer & analyser (IA)</button>}
          <button className="primary" onClick={runAnalysis} disabled={['ANALYSIS_RUNNING','ARCHIVED','DRAFT'].includes(campaign.status)}>Lancer la présélection</button>
          <button onClick={archive} disabled={campaign.status === 'ARCHIVED'}>Archiver</button>
        </div>
      </div>
      {msg && <div className="success">{String(msg)}</div>}
      {err && <div className="error">{err}</div>}

      <section className="card">
        <h3>Nombre de candidats à retenir pour l'entretien</h3>
        <p className="muted small">Définissez combien de candidats l’IA doit sélectionner après analyse.</p>
        <div className="actions" style={{alignItems:'center'}}>
          <input type="number" min="1" value={automation.maxCandidates} onChange={e=>setAutomation({...automation, maxCandidates:e.target.value})} style={{maxWidth:120}} />
          <button onClick={saveAutomation}>Enregistrer</button>
        </div>
      </section>
      {campaign.status === 'DRAFT' && (
        <div className="card" style={{borderLeft:'4px solid #f59e0b'}}>
          <strong>Campagne en brouillon</strong>
          <p className="muted" style={{margin:'8px 0 0'}}>Pour publier : 1) vérifiez/enregistrez le profil de poste, 2) vérifiez/enregistrez les critères (somme = 100%), 3) indiquez le nombre de candidats à retenir, puis cliquez sur <b>Publier</b>. Une fois publiée, l’offre apparaît sur la page publique.</p>
          <div className="actions" style={{marginTop:12}}>
            <button onClick={applyDefaults}>Appliquer le modèle par défaut du poste</button>
          </div>
        </div>
      )}

      <div className="grid2">
        <section className="card">
          <h3>Profil de poste (RG01)</h3>
          <p className="muted small">L’IA utilisera toutes ces informations pour analyser les dossiers.</p>
          <label>Stacks / compétences techniques requises (séparées par virgule)
            <input value={reqForm.requiredSkills} onChange={e=>setReqForm({...reqForm, requiredSkills:e.target.value})} placeholder="Ex: React, Node.js, MySQL, Git, Docker" />
          </label>
          <label>Stacks / compétences souhaitées (bonus)
            <input value={reqForm.desiredSkills} onChange={e=>setReqForm({...reqForm, desiredSkills:e.target.value})} placeholder="Ex: TypeScript, Next.js, Redis" />
          </label>
          <label>Formations acceptées
            <input value={reqForm.requiredEducation} onChange={e=>setReqForm({...reqForm, requiredEducation:e.target.value})} placeholder="Ex: Licence informatique, BTS informatique" />
          </label>
          <label>Expérience minimum (années)<input type="number" value={reqForm.minExperienceYears} onChange={e=>setReqForm({...reqForm, minExperienceYears:e.target.value})} /></label>
          <label>Langues<input value={reqForm.languages} onChange={e=>setReqForm({...reqForm, languages:e.target.value})} placeholder="Ex: Français, Anglais" /></label>
          <button onClick={saveReq}>Enregistrer le profil</button>
        </section>

        <section className="card">
          <h3>Critères d'évaluation (RG02/RG03)</h3>
          <p className="muted small">L’IA note chaque candidat sur ces critères. Somme des poids = 100. Vous pouvez ajouter/modifier des critères et préciser des stacks spécifiques dans <code>description</code> ou <code>config</code>.</p>
          <textarea rows={14} value={criteriaText} onChange={e=>setCriteriaText(e.target.value)} />
          <div className="actions">
            <button onClick={saveCriteria}>Enregistrer les critères</button>
          </div>
          <p className="muted small">Exemple : name="Compétences techniques", weight=35, isMandatory=true, minScore=50, description="React, Node.js, PostgreSQL, Docker", config.stacks=["React","Node.js","PostgreSQL","Docker"].</p>
        </section>
      </div>

      <section className="card">
        <h3>Automatisation (planification)</h3>
        <div className="grid3">
          <label>Mode<select value={automation.mode} onChange={e=>setAutomation({...automation, mode:e.target.value})}>
            <option value="MANUAL">Manuel</option>
            <option value="DATE">Date précise</option>
            <option value="DELAY_DAYS">Après N jours</option>
          </select></label>
          <label>Date/heure (mode DATE)<input type="datetime-local" value={automation.scheduledAt ? String(automation.scheduledAt).slice(0,16) : ''} onChange={e=>setAutomation({...automation, scheduledAt: e.target.value ? new Date(e.target.value).toISOString() : null})} /></label>
          <label>Délai en jours<input type="number" value={automation.delayDays ?? ''} onChange={e=>setAutomation({...automation, delayDays: e.target.value ? Number(e.target.value) : null})} /></label>
          <label>Nombre de candidats à retenir pour l'entretien<input type="number" min="1" value={automation.maxCandidates} onChange={e=>setAutomation({...automation, maxCandidates:e.target.value})} /></label>
          <label>Score minimum<input type="number" value={automation.minScore ?? ''} onChange={e=>setAutomation({...automation, minScore:e.target.value})} /></label>
          <label className="check"><input type="checkbox" checked={!!automation.requireValidation} onChange={e=>{ const v=e.target.checked; setAutomation({...automation, requireValidation:v, ...(v ? {autoSendConvocations:false} : {})}); }} /> Validation RH requise avant envoi</label>
          <label className="check"><input type="checkbox" checked={!!automation.autoSendConvocations} onChange={e=>setAutomation({...automation, autoSendConvocations:e.target.checked})} disabled={automation.requireValidation !== false} /> Envoi automatique des convocations (sans validation)</label>
          <label>Date entretien (auto)<input value={automation.interviewDate || ''} onChange={e=>setAutomation({...automation, interviewDate:e.target.value})} placeholder="2026-01-15" /></label>
          <label>Heure entretien (auto)<input value={automation.interviewTime || ''} onChange={e=>setAutomation({...automation, interviewTime:e.target.value})} placeholder="09:00" /></label>
          <label>Lieu entretien (auto)<input value={automation.interviewLocation || ''} onChange={e=>setAutomation({...automation, interviewLocation:e.target.value})} placeholder="Adresse / salle" /></label>
        </div>
        <p className="muted small">Mode 100% automatique : décochez “Validation RH requise” puis cochez “Envoi automatique des convocations”. Créez un modèle de convocation (ou le système en utilisera/créera un). Les champs date/heure/lieu ci-dessus seront injectés automatiquement dans le mail.</p>
        <button onClick={saveAutomation}>Enregistrer l'automatisation</button>
      </section>

      <section className="card">
        <h3>Candidatures ({applications.length})</h3>
        <table className="table">
          <thead><tr><th>Candidat</th><th>Email</th><th>Statut</th><th>Score</th><th>Rang</th></tr></thead>
          <tbody>
            {applications.map((a) => (
              <tr key={a.id}>
                <td>{a.candidate.firstName} {a.candidate.lastName}</td>
                <td>{a.candidate.email}</td>
                <td><span className="badge">{a.status}</span></td>
                <td>{a.evaluation?.totalScore ?? '—'}</td>
                <td>{a.evaluation?.rank ?? '—'}</td>
              </tr>
            ))}
            {applications.length === 0 && <tr><td colSpan="5" className="muted">Aucune candidature.</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card">
        <div className="page-header">
          <h3>Résultats & présélection</h3>
          <div className="actions">
            <button onClick={loadResults}>Charger les résultats</button>
            <button onClick={validateShortlist} disabled={!results?.shortlist || results.shortlist.isValidated}>Valider la shortlist (RG11)</button>
          </div>
        </div>
        {results?.shortlist ? (
          <>
            <p className="muted">Shortlist: {results.shortlist.name} — validée: {results.shortlist.isValidated ? 'Oui' : 'Non'} — max: {results.shortlist.maxCandidates}</p>
            <table className="table">
              <thead><tr><th>Rang</th><th>Candidat</th><th>Score</th><th>Statut</th></tr></thead>
              <tbody>
                {results.shortlist.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.rank}</td>
                    <td>{it.application.candidate.firstName} {it.application.candidate.lastName}</td>
                    <td>{it.finalScore}</td>
                    <td>{it.status}{it.isManual ? ' (manuel)' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : <p className="muted">Aucun résultat chargé.</p>}
      </section>

      <section className="card">
        <h3>Convocation (email)</h3>
        <div className="grid2">
          <label>Nom du modèle<input value={template.name} onChange={e=>setTemplate({...template, name:e.target.value})} /></label>
          <label>Objet<input value={template.subject} onChange={e=>setTemplate({...template, subject:e.target.value})} /></label>
        </div>
        <label>Corps du message<textarea rows={8} value={template.body} onChange={e=>setTemplate({...template, body:e.target.value})} /></label>
        <button onClick={createTemplate}>Créer le modèle</button>
        <div className="grid3" style={{marginTop:12}}>
          <label>Modèle email
            <select value={templateId} onChange={e=>setTemplateId(e.target.value)}>
              <option value="">-- Sélectionner un modèle --</option>
              {templates.map(t => <option key={t.id} value={t.id}>{t.name} ({t.type})</option>)}
            </select>
          </label>
          <label>Date entretien<input value={interview.date} onChange={e=>setInterview({...interview, date:e.target.value})} placeholder="2026-01-15" /></label>
          <label>Heure<input value={interview.time} onChange={e=>setInterview({...interview, time:e.target.value})} placeholder="09:00" /></label>
        </div>
        <label>Lieu<input value={interview.location} onChange={e=>setInterview({...interview, location:e.target.value})} /></label>
        <button className="primary" onClick={sendConvocations} disabled={!results?.shortlist?.isValidated}>Envoyer les convocations</button>
        <p className="muted small">Variables: {'{{nom}} {{prenom}} {{poste}} {{date_entretien}} {{heure_entretien}} {{lieu_entretien}} {{nom_entreprise}}'}</p>
      </section>
    </div>
  );
}
