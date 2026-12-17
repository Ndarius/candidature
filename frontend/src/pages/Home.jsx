import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

const Arrow = () => <span aria-hidden="true">↗</span>;

export default function Home() {
  const [campaigns, setCampaigns] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/public/campaigns')
      .then((response) => setCampaigns(response.data || []))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="public-site">
      <header className="public-nav wrap">
        <Link className="wordmark" to="/" aria-label="Accueil Talents">
          <span className="brand-mark">T</span><span>talents<span className="wordmark-dot">.</span></span>
        </Link>
        <a className="nav-anchor" href="#offres">Explorer les offres <span>↓</span></a>
      </header>

      <main>
        <section className="hero wrap">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> LE BON TALENT, AU BON ENDROIT</div>
            <h1>La prochaine étape<br />de votre carrière<br /><em>commence ici.</em></h1>
            <p className="hero-lede">Des opportunités qui vous ressemblent. Découvrez nos postes ouverts et faites le premier pas vers un travail qui compte.</p>
            <a className="button button-dark" href="#offres">Voir les postes ouverts <Arrow /></a>
            <div className="hero-proof"><div className="proof-avatars"><span>A</span><span>M</span><span>K</span></div><span>Un parcours simple, une candidature en quelques minutes.</span></div>
          </div>
          <div className="hero-art" aria-label="Illustration abstraite de parcours professionnel" role="img">
            <div className="art-ring art-ring-one" /><div className="art-ring art-ring-two" />
            <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="art-core"><span>t.</span></div>
            <div className="art-note note-top"><span className="note-icon">✳</span><span><strong>Votre avenir</strong><small>à portée de clic</small></span></div>
            <div className="art-note note-bottom"><span className="note-icon note-icon-green">✓</span><span><strong>Votre prochaine</strong><small>aventure commence</small></span></div>
            <span className="art-spark spark-one">✳</span><span className="art-spark spark-two">✦</span>
          </div>
        </section>

        <section className="trust-strip">
          <div className="wrap trust-inner"><span>UN PROCESSUS PENSÉ POUR VOUS</span><div><b>01</b> Découvrez <i>·</i> <b>02</b> Candidatez <i>·</i> <b>03</b> Avancez</div></div>
        </section>

        <section className="jobs-section wrap" id="offres">
          <div className="section-heading">
            <div><div className="eyebrow">FAITES LE PROCHAIN PAS</div><h2>Des postes à<br /><em>votre mesure.</em></h2></div>
            <p>Une nouvelle opportunité peut tout changer.<br />Trouvez celle qui vous correspond.</p>
          </div>
          {error && <div className="notice notice-error">Impossible de charger les offres pour le moment. {error}</div>}
          {loading ? <div className="jobs-loading"><span className="loader" />Chargement des opportunités…</div> : null}
          {!loading && !error && campaigns.length === 0 && (
            <div className="empty-jobs"><div className="empty-icon">✳</div><h3>De nouvelles opportunités arrivent bientôt.</h3><p>Revenez nous voir prochainement pour découvrir les postes ouverts.</p></div>
          )}
          {!loading && campaigns.length > 0 && <div className="job-grid">{campaigns.map((job) => (
            <article className="job-card" key={job.id}>
              <div className="job-card-top"><span className="job-tag">OPPORTUNITÉ</span><span className="job-arrow"><Arrow /></span></div>
              <h3>{job.title}</h3>
              <p className="job-company">{job.company?.name || 'Notre équipe'}</p>
              <p className="job-description">{job.description || job.missions || 'Rejoignez une équipe engagée et participez à des projets qui font la différence.'}</p>
              <div className="job-meta">{job.location && <span>⌖ {job.location}</span>}{job.contractType && <span>◷ {job.contractType}</span>}</div>
              <Link className="job-link" to={`/apply/${job.id}`}>Découvrir l’offre <Arrow /></Link>
            </article>
          ))}</div>}
          <div className="jobs-footnote"><span className="footnote-star">✳</span> Une offre vous parle ? Votre prochain chapitre est peut-être ici.</div>
        </section>

        <section className="closing-band"><div className="wrap closing-inner"><div><div className="eyebrow eyebrow-light">CHAQUE PARCOURS EST UNIQUE</div><h2>Le vôtre mérite<br />une belle <em>rencontre.</em></h2></div><a href="#offres" className="button button-light">Trouver mon opportunité <Arrow /></a><span className="closing-ornament">✳</span></div></section>
      </main>

      <footer className="public-footer"><div className="wrap footer-inner"><Link className="wordmark footer-brand" to="/"><span className="brand-mark">T</span><span>talents<span className="wordmark-dot">.</span></span></Link><span className="footer-copy">© {new Date().getFullYear()} Talents. Tous les parcours commencent quelque part.</span><Link className="rh-footer-link" to="/admin">Espace RH</Link></div></footer>
    </div>
  );
}
