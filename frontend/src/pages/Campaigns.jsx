import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

const JOB_PRESETS = {
  'Développeur web': "Développer et maintenir des applications web.\nParticiper à l'analyse des besoins et à la conception technique.\nCorriger les bugs et améliorer les performances.\nCollaborer avec l'équipe produit et design.",
  'Développeur mobile': "Développer et maintenir des applications mobiles.\nImplémenter de nouvelles fonctionnalités.\nTester, déboguer et optimiser les performances.\nPublier et suivre les versions sur les stores.",
  'Designer UI/UX': "Concevoir des interfaces claires et attractives.\nRéaliser des maquettes et prototypes.\nAméliorer l'expérience utilisateur.\nCollaborer avec les équipes produit et développement.",
  'Community Manager': "Gérer les réseaux sociaux de l'entreprise.\nCréer et planifier du contenu.\nInteragir avec la communauté et répondre aux messages.\nSuivre les performances et proposer des améliorations.",
  'Comptable': "Enregistrer et contrôler les opérations comptables.\nPréparer les états financiers et rapports.\nSuivre la facturation, paiements et trésorerie.\nAssurer la conformité fiscale et administrative.",
  'Assistant(e) administratif(ve)': "Gérer les courriers, appels et agendas.\nOrganiser les documents et dossiers administratifs.\nAppuyer l'équipe dans le suivi des tâches quotidiennes.\nAssurer l'accueil et l'orientation des visiteurs.",
  'Commercial(e)': "Prospecter de nouveaux clients.\nPrésenter et vendre les produits/services.\nSuivre la relation client et les ventes.\nAtteindre les objectifs commerciaux.",
  'Responsable RH': "Piloter le recrutement et l'intégration des collaborateurs.\nGérer les dossiers administratifs du personnel.\nSuivre la performance et le climat social.\nMettre en œuvre la politique RH.",
  'Chef de projet': "Planifier et coordonner les projets.\nSuivre les délais, budgets et livrables.\nCoordonner les équipes et parties prenantes.\nAssurer le reporting et la qualité des livrables.",
  'Agent de support technique': "Assister les utilisateurs et résoudre les incidents.\nDiagnostiquer les problèmes techniques.\nDocumenter les solutions et assurer le suivi.\nEscalader les cas complexes si nécessaire.",
  'Data Analyst': "Collecter, nettoyer et analyser les données.\nProduire des tableaux de bord et rapports.\nIdentifier des tendances et recommandations.\nAccompagner les équipes dans les décisions data-driven.",
  'Chargé(e) marketing': "Concevoir et exécuter des campagnes marketing.\nAnalyser le marché et le comportement des clients.\nContribuer à la stratégie de communication.\nMesurer les résultats des actions marketing.",
};

const STACK_PRESETS = {
  'Développeur web': ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Vue.js', 'Next.js', 'Node.js', 'PHP', 'Laravel', 'MySQL', 'PostgreSQL', 'Git', 'Docker', 'API REST'],
  'Développeur mobile': ['Flutter', 'Dart', 'React Native', 'Android', 'iOS', 'Kotlin', 'Swift', 'Firebase', 'API REST', 'Git'],
  'Designer UI/UX': ['Figma', 'Adobe XD', 'Photoshop', 'Illustrator', 'Prototypage', 'Design System', 'Wireframe', 'UX Research'],
  'Community Manager': ['Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'Canva', 'CapCut', 'Meta Business Suite', 'Copywriting', 'Planification de contenu'],
  'Comptable': ['Excel', 'Sage', 'Comptabilité générale', 'Fiscalité', 'Facturation', 'Gestion de trésorerie', 'Odoo'],
  'Assistant(e) administratif(ve)': ['Word', 'Excel', 'PowerPoint', 'Google Workspace', 'Gestion d’agenda', 'Archivage', 'Rédaction'],
  'Commercial(e)': ['Prospection', 'CRM', 'Négociation', 'Excel', 'WhatsApp Business', 'Techniques de vente'],
  'Responsable RH': ['Recrutement', 'Gestion administrative', 'Paie', 'SIRH', 'Excel', 'Droit du travail', 'Onboarding'],
  'Chef de projet': ['Gestion de projet', 'Scrum', 'Trello', 'Jira', 'Notion', 'Excel', 'Reporting'],
  'Agent de support technique': ['Support client', 'Windows', 'Linux', 'Réseaux', 'Ticketing', 'Maintenance', 'Dépannage'],
  'Data Analyst': ['Excel', 'SQL', 'Power BI', 'Python', 'Google Sheets', 'Data visualization', 'Reporting'],
  'Chargé(e) marketing': ['SEO', 'Google Ads', 'Meta Ads', 'Email marketing', 'Canva', 'Analytics', 'Copywriting'],
};

const JOB_TITLES = [...Object.keys(JOB_PRESETS), 'Autre'];
const CONTRACT_TYPES = ['CDI', 'CDD', 'Stage', 'Freelance', 'Alternance', 'Temps plein', 'Temps partiel', 'Prestation', 'Autre'];
const LOCATIONS = ['Cotonou', 'Abomey-Calavi', 'Porto-Novo', 'Parakou', 'Bohicon', 'Abomey', 'Natitingou', 'Ouidah', 'Lokossa', 'Djougou', 'Kandi', 'Sèmè-Podji', 'Autre'];
const EXPERIENCE_LEVELS = ['Sans expérience', '0 à 1 an', '1 à 2 ans', '2 à 3 ans', '3 à 5 ans', '5 à 10 ans', 'Plus de 10 ans', 'Autre'];

const empty = { title: '', description: '', missions: '', location: '', contractType: '', experienceLevel: '', openAt: '', closeAt: '' };

export default function Campaigns() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [durationDays, setDurationDays] = useState('');
  const [autoMode, setAutoMode] = useState(false);
  const [maxCandidates, setMaxCandidates] = useState(5);
  const [selectedStacks, setSelectedStacks] = useState([]);
  const [customStack, setCustomStack] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [interviewTime, setInterviewTime] = useState('');
  const [interviewLocation, setInterviewLocation] = useState('');

  // Select states
  const [titleChoice, setTitleChoice] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [contractChoice, setContractChoice] = useState('');
  const [customContract, setCustomContract] = useState('');
  const [locationChoice, setLocationChoice] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [experienceChoice, setExperienceChoice] = useState('');
  const [customExperience, setCustomExperience] = useState('');

  const load = () => api('/campaigns').then((r) => setItems(r.data)).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, []);

  const publishCampaign = async (id) => {
    setError('');
    try { await api(`/campaigns/${id}/publish`, { method: 'POST' }); load(); }
    catch (e) { setError(e.message); }
  };
  const archiveCampaign = async (id) => {
    if (!confirm('Archiver cette campagne ?')) return;
    setError('');
    try { await api(`/campaigns/${id}/archive`, { method: 'POST' }); load(); }
    catch (e) { setError(e.message); }
  };
  const deleteCampaign = async (id) => {
    if (!confirm('Supprimer définitivement cette campagne ? Cette action est irréversible.')) return;
    setError('');
    try { await api(`/campaigns/${id}`, { method: 'DELETE' }); load(); }
    catch (e) { setError(e.message); }
  };

  const closeCampaign = async (id) => {
    if (!confirm('Fermer cette campagne maintenant ? L\'IA lancera l\'analyse automatiquement après fermeture.')) return;
    setError('');
    try {
      const r = await api(`/campaigns/${id}/close`, { method: 'POST', body: { analyzeNow: true } });
      const msg = r.data?.analysis ? `Campagne fermée et analysée. Présélectionnés: ${r.data.analysis.shortlisted}` : (r.data?.analysisError ? `Campagne fermée, mais analyse non lancée: ${r.data.analysisError}` : 'Campagne fermée.');
      alert(msg);
      load();
    } catch (e) { setError(e.message); }
  };

  const startEdit = (c) => {
    setEditingId(c.id);
    setShow(true);
    setForm({
      title: c.title || '',
      description: c.description || '',
      missions: c.missions || '',
      location: c.location || '',
      contractType: c.contractType || '',
      experienceLevel: c.experienceLevel || '',
      openAt: c.openAt ? String(c.openAt).slice(0,16) : '',
      closeAt: c.closeAt ? String(c.closeAt).slice(0,16) : '',
    });
    setDurationDays('');
    const t = JOB_TITLES.includes(c.title) ? c.title : (c.title ? 'Autre' : '');
    setTitleChoice(t); setCustomTitle(t === 'Autre' ? c.title : '');
    const ct = CONTRACT_TYPES.includes(c.contractType) ? c.contractType : (c.contractType ? 'Autre' : '');
    setContractChoice(ct); setCustomContract(ct === 'Autre' ? c.contractType : '');
    const loc = LOCATIONS.includes(c.location) ? c.location : (c.location ? 'Autre' : '');
    setLocationChoice(loc); setCustomLocation(loc === 'Autre' ? c.location : '');
    const ex = EXPERIENCE_LEVELS.includes(c.experienceLevel) ? c.experienceLevel : (c.experienceLevel ? 'Autre' : '');
    setExperienceChoice(ex); setCustomExperience(ex === 'Autre' ? c.experienceLevel : '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const onTitleChange = (e) => {
    const value = e.target.value;
    setTitleChoice(value);
    if (value === 'Autre') {
      setForm((f) => ({ ...f, title: customTitle, missions: '' }));
      setSelectedStacks([]);
    } else {
      setCustomTitle('');
      setForm((f) => ({
        ...f,
        title: value,
        missions: JOB_PRESETS[value] || f.missions,
      }));
      setSelectedStacks(STACK_PRESETS[value] || []);
    }
  };

  const onCustomTitle = (e) => {
    const value = e.target.value;
    setCustomTitle(value);
    setForm((f) => ({ ...f, title: value }));
  };

  const onContractChange = (e) => {
    const value = e.target.value;
    setContractChoice(value);
    if (value === 'Autre') {
      setForm((f) => ({ ...f, contractType: customContract }));
    } else {
      setCustomContract('');
      setForm((f) => ({ ...f, contractType: value }));
    }
  };

  const onLocationChange = (e) => {
    const value = e.target.value;
    setLocationChoice(value);
    if (value === 'Autre') {
      setForm((f) => ({ ...f, location: customLocation }));
    } else {
      setCustomLocation('');
      setForm((f) => ({ ...f, location: value }));
    }
  };

  const onExperienceChange = (e) => {
    const value = e.target.value;
    setExperienceChoice(value);
    if (value === 'Autre') {
      setForm((f) => ({ ...f, experienceLevel: customExperience }));
    } else {
      setCustomExperience('');
      setForm((f) => ({ ...f, experienceLevel: value }));
    }
  };

  const resetForm = () => {
    setForm(empty);
    setTitleChoice(''); setCustomTitle('');
    setContractChoice(''); setCustomContract('');
    setLocationChoice(''); setCustomLocation('');
    setExperienceChoice(''); setCustomExperience('');
    setAutoMode(false);
    setMaxCandidates(5);
    setSelectedStacks([]);
    setCustomStack('');
    setInterviewDate('');
    setInterviewTime('');
    setInterviewLocation('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      ...form,
      title: titleChoice === 'Autre' ? customTitle : (form.title || titleChoice),
      contractType: contractChoice === 'Autre' ? customContract : (form.contractType || contractChoice),
      location: locationChoice === 'Autre' ? customLocation : (form.location || locationChoice),
      experienceLevel: experienceChoice === 'Autre' ? customExperience : (form.experienceLevel || experienceChoice),
      openAt: form.openAt ? new Date(form.openAt).toISOString() : null,
      closeAt: form.closeAt ? new Date(form.closeAt).toISOString() : null,
      requiredSkills: selectedStacks,
      desiredSkills: [],
    };
    if (!payload.title.trim()) return setError("L'intitulé du poste est requis.");
    try {
      let campaignId = editingId;
      if (editingId) {
        await api(`/campaigns/${editingId}`, { method: 'PATCH', body: payload });
      } else {
        const created = await api('/campaigns', { method: 'POST', body: payload });
        campaignId = created?.data?.id;
      }
      if (campaignId) {
        await api(`/campaigns/${campaignId}/automation`, {
          method: 'PUT',
          body: {
            mode: 'MANUAL',
            maxCandidates: Number(maxCandidates) || 5,
            minScore: 0,
            requireValidation: !autoMode,
            autoSendConvocations: !!autoMode,
            interviewDate: interviewDate || null,
            interviewTime: interviewTime || null,
            interviewLocation: interviewLocation || null,
          },
        });
      }
      resetForm();
      setDurationDays('');
      setEditingId(null);
      setShow(false);
      load();
    } catch (err) { setError(err.message); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Campagnes de recrutement</h2>
          <p className="muted">Créez vos offres, puis publiez-les pour les rendre visibles sur la page publique.</p>
        </div>
        <button className="primary" onClick={() => { if (show) { resetForm(); setEditingId(null); } setShow(!show); }}>{show ? 'Fermer' : 'Nouvelle campagne'}</button>
      </div>
      {error && <div className="error">{error}</div>}

      {show && (
        <form className="card form" onSubmit={submit}>
          <h3>{editingId ? 'Modifier la campagne' : 'Nouvelle campagne'}</h3>
          <div className="grid2">
            <label>Intitulé du poste *
              <select value={titleChoice} onChange={onTitleChange} required>
                <option value="">-- Sélectionner un poste --</option>
                {JOB_TITLES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            {titleChoice === 'Autre' && (
              <label>Précisez l'intitulé du poste *
                <input value={customTitle} onChange={onCustomTitle} placeholder="Ex: Responsable logistique" required />
              </label>
            )}
          </div>

          <label>Description du poste
            <textarea value={form.description} onChange={set('description')} placeholder="Décrivez brièvement le poste, le contexte et le profil recherché..." />
          </label>

          <label>Missions principales
            <textarea rows={5} value={form.missions} onChange={set('missions')} placeholder="Listez les missions (une par ligne)..." />
            {titleChoice && titleChoice !== 'Autre' && <span className="muted small">Missions préremplies pour ce poste (modifiable).</span>}
          </label>

          <div className="card" style={{background:'#fafaf7'}}>
            <h4 style={{marginBottom:6}}>Stacks / outils / compétences à prendre en compte</h4>
            <p className="muted small" style={{marginBottom:10}}>Sélectionnez les stacks préenregistrées pour le poste ou ajoutez les vôtres. L’IA s’en servira pour analyser les dossiers.</p>
            <div style={{display:'flex', flexWrap:'wrap', gap:8, marginBottom:10}}>
              {(STACK_PRESETS[titleChoice] || []).map((stack) => {
                const active = selectedStacks.includes(stack);
                return (
                  <button type="button" key={stack} onClick={() => setSelectedStacks((prev) => active ? prev.filter(s=>s!==stack) : [...prev, stack])}
                    style={{padding:'6px 10px', borderRadius:20, border:'1px solid #d8d8cf', background: active ? '#e8f2d8' : '#fff', fontSize:12}}>
                    {active ? '✓ ' : '+ '}{stack}
                  </button>
                );
              })}
              {(!titleChoice || titleChoice === 'Autre') && <span className="muted small">Choisissez un poste pour voir des suggestions, ou ajoutez vos propres stacks ci-dessous.</span>}
            </div>
            <div className="actions" style={{alignItems:'center'}}>
              <input value={customStack} onChange={(e)=>setCustomStack(e.target.value)} placeholder="Ajouter une stack/outils (ex: Docker, SAP...)" style={{maxWidth:320}} />
              <button type="button" onClick={() => {
                const v = customStack.trim();
                if (!v) return;
                if (!selectedStacks.includes(v)) setSelectedStacks((prev)=>[...prev, v]);
                setCustomStack('');
              }}>Ajouter</button>
            </div>
            {selectedStacks.length > 0 && (
              <p className="muted small" style={{marginTop:10}}><strong>Stacks retenues :</strong> {selectedStacks.join(', ')}</p>
            )}
          </div>

          <div className="grid2">
            <label>Type de contrat
              <select value={contractChoice} onChange={onContractChange}>
                <option value="">-- Sélectionner --</option>
                {CONTRACT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            {contractChoice === 'Autre' && (
              <label>Précisez le type de contrat
                <input value={customContract} onChange={(e) => { setCustomContract(e.target.value); setForm((f) => ({ ...f, contractType: e.target.value })); }} placeholder="Ex: Consultation" />
              </label>
            )}

            <label>Localisation (Bénin)
              <select value={locationChoice} onChange={onLocationChange}>
                <option value="">-- Sélectionner une ville --</option>
                {LOCATIONS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            {locationChoice === 'Autre' && (
              <label>Précisez la localisation
                <input value={customLocation} onChange={(e) => { setCustomLocation(e.target.value); setForm((f) => ({ ...f, location: e.target.value })); }} placeholder="Ex: Savalou" />
              </label>
            )}
          </div>

          <div className="grid2">
            <label>Niveau d'expérience
              <select value={experienceChoice} onChange={onExperienceChange}>
                <option value="">-- Sélectionner --</option>
                {EXPERIENCE_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </label>
            {experienceChoice === 'Autre' && (
              <label>Précisez le niveau d'expérience
                <input value={customExperience} onChange={(e) => { setCustomExperience(e.target.value); setForm((f) => ({ ...f, experienceLevel: e.target.value })); }} placeholder="Ex: Minimum 4 ans en agence" />
              </label>
            )}
          </div>

          <div className="grid2">
            <label>Date d'ouverture des candidatures
              <input type="datetime-local" value={form.openAt} onChange={set('openAt')} />
            </label>
            <label>Date de clôture des candidatures
              <input type="datetime-local" value={form.closeAt} onChange={set('closeAt')} />
            </label>
          </div>
          <label>Ou définir une durée (jours) à partir de l'ouverture
            <input type="number" min="1" value={durationDays} onChange={(e) => {
              const v = e.target.value;
              setDurationDays(v);
              if (v && form.openAt) {
                const d = new Date(form.openAt);
                d.setDate(d.getDate() + Number(v));
                const pad = (n) => String(n).padStart(2,'0');
                const local = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                setForm((f) => ({ ...f, closeAt: local }));
              }
            }} placeholder="Ex: 15" />
            <span className="muted small">Si vous indiquez une durée et une date d'ouverture, la date de clôture est calculée automatiquement.</span>
          </label>

          <div className="card" style={{background:'#f8faf7', border:'1px solid #e5ebe0'}}>
            <h4 style={{marginBottom:8}}>Traitement des candidatures</h4>
            <label className="check">
              <input type="checkbox" checked={autoMode} onChange={(e)=>setAutoMode(e.target.checked)} />
              Mode automatique (l’IA analyse, sélectionne et envoie les convocations sans validation manuelle)
            </label>
            <label style={{marginTop:10}}>Nombre de candidats à retenir pour l'entretien
              <input type="number" min="1" value={maxCandidates} onChange={(e)=>setMaxCandidates(e.target.value)} style={{maxWidth:160}} />
            </label>
            {autoMode && (
              <div className="grid3" style={{marginTop:10}}>
                <label>Date entretien<input value={interviewDate} onChange={(e)=>setInterviewDate(e.target.value)} placeholder="2026-01-15" /></label>
                <label>Heure entretien<input value={interviewTime} onChange={(e)=>setInterviewTime(e.target.value)} placeholder="09:00" /></label>
                <label>Lieu entretien<input value={interviewLocation} onChange={(e)=>setInterviewLocation(e.target.value)} placeholder="Adresse / salle" /></label>
              </div>
            )}
            <p className="muted small" style={{marginTop:8}}>
              {autoMode
                ? "Mode automatique activé : après clôture/lancement, l’IA analysera, sélectionnera, validera et enverra les convocations automatiquement (date/heure/lieu inclus). Vous verrez juste les résultats."
                : "Mode manuel : vous pourrez vérifier et valider la shortlist avant l’envoi des convocations."}
            </p>
          </div>

          <div className="actions">
            <button className="primary" type="submit">{editingId ? 'Enregistrer les modifications' : 'Créer la campagne (brouillon)'}</button>
            <button type="button" onClick={() => { resetForm(); setEditingId(null); setShow(false); }}>Annuler</button>
          </div>
        </form>
      )}

      <div className="card">
        <table className="table">
          <thead><tr><th>Titre</th><th>Statut</th><th>Candidatures</th><th>Critères</th><th>Actions</th></tr></thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id}>
                <td>{c.title}</td>
                <td><span className="badge">{c.status}</span></td>
                <td>{c._count?.applications ?? 0}</td>
                <td>{c._count?.criteria ?? 0}</td>
                <td>
                  <div className="actions">
                    <Link className="btn" to={`/rh/campaigns/${c.id}`}>Ouvrir</Link>
                    {c.status !== 'ARCHIVED' && <button onClick={() => startEdit(c)}>Modifier</button>}
                    {c.status === 'DRAFT' && <button onClick={() => publishCampaign(c.id)}>Publier</button>}
                    {(c.status === 'PUBLISHED' || c.status === 'OPEN') && <button onClick={() => closeCampaign(c.id)}>Fermer & analyser</button>}
                    {c.status !== 'ARCHIVED' && <button onClick={() => archiveCampaign(c.id)}>Archiver</button>}
                    <button onClick={() => deleteCampaign(c.id)} style={{color:'#b91c1c'}}>Supprimer</button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan="5" className="muted">Aucune campagne. Cliquez sur "Nouvelle campagne".</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
