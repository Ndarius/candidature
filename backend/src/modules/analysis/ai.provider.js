import { env } from '../../config/env.js';

/**
 * POINT D'INTÉGRATION IA
 * ----------------------
 * Ce fichier est l'unique point d'entrée vers l'IA d'analyse.
 * L'utilisateur peut remplacer l'implémentation de `analyzeCandidateWithAI`
 * par son propre fournisseur (OpenAI, Claude, Gemini, modèle local, etc.).
 *
 * Contrat attendu (retour):
 * {
 *   totalScore: number (0-100),
 *   isEligible: boolean,
 *   summary: string,
 *   strengths: string[],
 *   weaknesses: string[],
 *   missingItems: string[],
 *   extractedData: {
 *     identity?: {...}, education?: [...], experience?: [...],
 *     skills?: [...], certifications?: [...], languages?: [...], projects?: [...]
 *   },
 *   criteriaScores: [
 *     { criterionId: string, score: number (0-100), justification: string, matched: string[], missing: string[] }
 *   ]
 * }
 */

export async function analyzeCandidateWithAI({ campaign, criteria, jobRequirements, application, documentsText }) {
  // Si aucune clé API n'est configurée, on retourne une évaluation "à vérifier"
  // pour ne pas bloquer le projet. L'utilisateur branchera son IA ici.
  if (!env.ai.apiKey || !env.ai.apiUrl) {
    return buildFallbackEvaluation({ criteria, documentsText });
  }

  const prompt = buildPrompt({ campaign, criteria, jobRequirements, application, documentsText });

  const body = {
    model: env.ai.model,
    temperature: 0.2,
    messages: [
      {
        role: 'system',
        content:
          "Tu es un assistant de présélection RH. Tu analyses uniquement les informations présentes dans le dossier. " +
          "Tu n'inventes jamais de compétences, diplômes ou expériences. " +
          "Si une information est absente ou incertaine, signale-la explicitement. " +
          "Réponds STRICTEMENT en JSON valide selon le schéma demandé.",
      },
      { role: 'user', content: prompt },
    ],
  };
  // OpenAI-compatible JSON mode (ignoré si non supporté par le provider)
  if ((env.ai.provider || '').includes('openai')) {
    body.response_format = { type: 'json_object' };
  }

  const response = await fetch(env.ai.apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${env.ai.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`AI provider error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  // Format OpenAI-compatible: choices[0].message.content
  let content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Réponse IA invalide: contenu manquant');
  if (Array.isArray(content)) content = content.map(p => p.text || p).join('\n');
  content = String(content).trim();
  // Nettoyage éventuel des fences markdown
  content = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  const parsed = JSON.parse(content);
  return normalizeAiResult(parsed, criteria);
}

function buildPrompt({ campaign, criteria, jobRequirements, application, documentsText }) {
  return `
Analyse la candidature suivante pour le poste "${campaign.title}".

## Poste
- Titre: ${campaign.title}
- Description: ${campaign.description || ''}
- Missions: ${campaign.missions || ''}
- Expérience demandée: ${campaign.experienceLevel || ''} (min années: ${jobRequirements?.minExperienceYears ?? 'non précisé'})
- Compétences requises: ${(jobRequirements?.requiredSkills || []).join(', ') || 'non précisées'}
- Compétences souhaitées: ${(jobRequirements?.desiredSkills || []).join(', ') || 'non précisées'}
- Formations requises: ${(jobRequirements?.requiredEducation || []).join(', ') || 'non précisées'}
- Langues: ${(jobRequirements?.languages || []).join(', ') || 'non précisées'}

## Critères d'évaluation (la somme des poids = 100)
${criteria.map((c) => `- ${c.id} | ${c.name} | poids=${c.weight}% | obligatoire=${c.isMandatory} | minScore=${c.minScore ?? 'n/a'} | description=${c.description || ''} | config=${JSON.stringify(c.config || {})}`).join('\n')}

## Candidat
- Nom: ${application.candidate.firstName} ${application.candidate.lastName}
- Email: ${application.candidate.email}
- Téléphone: ${application.candidate.phone || ''}
- Localisation: ${application.candidate.address || ''}

## Contenu extrait des documents
${documentsText || '[Aucun texte extrait - CV illisible ou manquant]'}

## Schéma JSON attendu
{
  "totalScore": number,
  "isEligible": boolean,
  "summary": "string",
  "strengths": ["string"],
  "weaknesses": ["string"],
  "missingItems": ["string"],
  "extractedData": {
    "identity": {"fullName": "", "email": "", "phone": "", "location": ""},
    "education": [{"degree": "", "institution": "", "year": ""}],
    "experience": [{"title": "", "company": "", "duration": "", "description": ""}],
    "skills": ["string"],
    "certifications": ["string"],
    "languages": ["string"],
    "projects": ["string"]
  },
  "criteriaScores": [
    {
      "criterionId": "id_du_critere",
      "score": number,
      "justification": "string",
      "matched": ["string"],
      "missing": ["string"]
    }
  ]
}

Règles:
- Donne un score par critère entre 0 et 100.
- totalScore doit être la somme pondérée des scores critères.
- isEligible=false si un critère obligatoire n'est pas satisfait ou si des informations critiques manquent.
- N'invente rien. Base-toi uniquement sur le contenu fourni.
`.trim();
}

function normalizeAiResult(parsed, criteria) {
  // Sécurise la forme du résultat et recalcule le total pondéré.
  const byId = new Map((parsed.criteriaScores || []).map((s) => [s.criterionId, s]));
  const criteriaScores = criteria.map((c) => {
    const s = byId.get(c.id) || {};
    const score = clamp(Number(s.score ?? 0), 0, 100);
    return {
      criterionId: c.id,
      score,
      justification: String(s.justification || 'Non évalué par l\'IA.'),
      matched: Array.isArray(s.matched) ? s.matched : [],
      missing: Array.isArray(s.missing) ? s.missing : [],
    };
  });

  const totalScore = round2(criteriaScores.reduce((sum, s) => {
    const criterion = criteria.find((c) => c.id === s.criterionId);
    return sum + (s.score * (criterion.weight / 100));
  }, 0));

  // RG06: critères obligatoires / seuils
  let isEligible = parsed.isEligible !== false;
  for (const c of criteria) {
    const s = criteriaScores.find((x) => x.criterionId === c.id);
    if (c.isMandatory && s.score < (c.minScore ?? 50)) isEligible = false;
  }

  return {
    totalScore,
    isEligible,
    summary: String(parsed.summary || ''),
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
    weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses : [],
    missingItems: Array.isArray(parsed.missingItems) ? parsed.missingItems : [],
    extractedData: parsed.extractedData || {},
    criteriaScores,
    raw: parsed,
  };
}

function buildFallbackEvaluation({ criteria, documentsText }) {
  const hasText = Boolean(documentsText && documentsText.trim().length > 50);
  const criteriaScores = criteria.map((c) => ({
    criterionId: c.id,
    score: 0,
    justification: hasText
      ? "Analyse IA non configurée. Branchez votre fournisseur IA dans src/modules/analysis/ai.provider.js."
      : "Aucun texte exploitable extrait du dossier. Vérification manuelle requise.",
    matched: [],
    missing: hasText ? ['Analyse IA à configurer'] : ['CV illisible ou texte non extrait'],
  }));

  return {
    totalScore: 0,
    isEligible: false,
    summary: hasText
      ? "Évaluation non effectuée: le fournisseur IA n'est pas configuré. Le dossier est prêt pour analyse une fois l'IA branchée."
      : "Dossier non analysable automatiquement (texte manquant). Vérification manuelle requise.",
    strengths: [],
    weaknesses: hasText ? ['Analyse automatique indisponible (IA non configurée)'] : ['Document illisible ou incomplet'],
    missingItems: hasText ? ['Configuration IA'] : ['CV lisible / texte extractible'],
    extractedData: {},
    criteriaScores,
    raw: { fallback: true },
  };
}

function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
function round2(n) { return Math.round(n * 100) / 100; }
