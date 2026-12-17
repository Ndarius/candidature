import { prisma } from '../../config/prisma.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';
import { runCampaignAnalysis } from '../analysis/analysis.service.js';

const JOB_DEFAULTS = {
  'Développeur web': {
    requiredSkills: ['HTML', 'CSS', 'JavaScript', 'PHP', 'Laravel', 'MySQL', 'Git'],
    desiredSkills: ['React', 'Node.js', 'API REST', 'Docker'],
    requiredEducation: ['Licence en informatique', 'BTS informatique', 'Equivalent'],
    minExperienceYears: 1,
    languages: ['Français'],
    criteria: [
      { name: 'Compétences techniques', weight: 35, isMandatory: true, minScore: 50, description: 'Maîtrise des technologies web demandées' },
      { name: 'Expérience professionnelle', weight: 25, isMandatory: false, description: 'Expériences pertinentes en développement web' },
      { name: 'Formation académique', weight: 15, isMandatory: false, description: 'Diplôme et parcours de formation' },
      { name: 'Projets / réalisations', weight: 15, isMandatory: false, description: 'Projets, portfolio, réalisations concrètes' },
      { name: 'Communication & soft skills', weight: 10, isMandatory: false, description: 'Communication, autonomie, esprit d’équipe' },
    ],
  },
  'Développeur mobile': {
    requiredSkills: ['Flutter', 'Dart', 'API REST', 'Git'],
    desiredSkills: ['React Native', 'Firebase', 'Android', 'iOS'],
    requiredEducation: ['Licence en informatique', 'Equivalent'],
    minExperienceYears: 1,
    languages: ['Français'],
    criteria: [
      { name: 'Compétences techniques', weight: 35, isMandatory: true, minScore: 50, description: 'Maîtrise mobile (Flutter/React Native etc.)' },
      { name: 'Expérience professionnelle', weight: 25, isMandatory: false, description: 'Expériences en développement mobile' },
      { name: 'Formation académique', weight: 15, isMandatory: false, description: 'Diplôme et parcours' },
      { name: 'Projets / applications publiées', weight: 15, isMandatory: false, description: 'Apps réalisées, portfolio' },
      { name: 'Communication & soft skills', weight: 10, isMandatory: false, description: 'Communication et travail en équipe' },
    ],
  },
  'Designer UI/UX': {
    requiredSkills: ['Figma', 'UI Design', 'UX Research', 'Prototypage'],
    desiredSkills: ['Adobe XD', 'Illustrator', 'Design system', 'HTML/CSS'],
    requiredEducation: ['Licence design', 'Equivalent'],
    minExperienceYears: 1,
    languages: ['Français'],
    criteria: [
      { name: 'Compétences design', weight: 35, isMandatory: true, minScore: 50, description: 'Maîtrise des outils et principes UI/UX' },
      { name: 'Portfolio / réalisations', weight: 25, isMandatory: true, minScore: 40, description: 'Qualité des travaux présentés' },
      { name: 'Expérience professionnelle', weight: 20, isMandatory: false, description: 'Expériences pertinentes' },
      { name: 'Formation académique', weight: 10, isMandatory: false, description: 'Formation' },
      { name: 'Communication & collaboration', weight: 10, isMandatory: false, description: 'Communication et collaboration' },
    ],
  },
  'Community Manager': {
    requiredSkills: ['Réseaux sociaux', 'Création de contenu', 'Copywriting', 'Canva'],
    desiredSkills: ['Meta Ads', 'Analyse de performance', 'Photographie/vidéo'],
    requiredEducation: ['Licence communication/marketing', 'Equivalent'],
    minExperienceYears: 1,
    languages: ['Français'],
    criteria: [
      { name: 'Compétences social media', weight: 35, isMandatory: true, minScore: 50, description: 'Gestion de communautés et réseaux sociaux' },
      { name: 'Création de contenu', weight: 25, isMandatory: false, description: 'Qualité du contenu et créativité' },
      { name: 'Expérience professionnelle', weight: 20, isMandatory: false, description: 'Expériences pertinentes' },
      { name: 'Formation académique', weight: 10, isMandatory: false, description: 'Formation' },
      { name: 'Communication', weight: 10, isMandatory: false, description: 'Aisance rédactionnelle et relationnelle' },
    ],
  },
  'Comptable': {
    requiredSkills: ['Comptabilité générale', 'Excel', 'Facturation', 'Fiscalité de base'],
    desiredSkills: ['Sage', 'Logiciel comptable', 'Gestion de trésorerie'],
    requiredEducation: ['Licence comptabilité/gestion', 'BTS comptabilité'],
    minExperienceYears: 1,
    languages: ['Français'],
    criteria: [
      { name: 'Compétences comptables', weight: 35, isMandatory: true, minScore: 50, description: 'Maîtrise des bases comptables et outils' },
      { name: 'Expérience professionnelle', weight: 25, isMandatory: false, description: 'Expérience en comptabilité/gestion' },
      { name: 'Formation académique', weight: 20, isMandatory: true, minScore: 40, description: 'Diplôme adapté' },
      { name: 'Rigueur & organisation', weight: 10, isMandatory: false, description: 'Rigueur, confidentialité, organisation' },
      { name: 'Outils bureautiques', weight: 10, isMandatory: false, description: 'Excel, logiciels comptables' },
    ],
  },
};

const DEFAULT_CRITERIA = [
  { name: 'Compétences techniques / métier', weight: 30, isMandatory: true, minScore: 50, description: 'Adéquation avec les compétences requises' },
  { name: 'Expérience professionnelle', weight: 25, isMandatory: false, description: 'Expériences pertinentes pour le poste' },
  { name: 'Formation académique', weight: 20, isMandatory: false, description: 'Diplômes et formations' },
  { name: 'Certifications / réalisations', weight: 10, isMandatory: false, description: 'Certifications, projets, preuves' },
  { name: 'Soft skills & motivation', weight: 15, isMandatory: false, description: 'Communication, motivation, adéquation' },
];

function getDefaultsForTitle(title = '') {
  const key = Object.keys(JOB_DEFAULTS).find(k => k.toLowerCase() === title.toLowerCase().trim());
  return key ? JOB_DEFAULTS[key] : null;
}

export async function listCampaigns({ companyId }) {
  return prisma.recruitmentCampaign.findMany({
    where: { companyId },
    orderBy: { createdAt: 'desc' },
    include: {
      _count: { select: { applications: true, criteria: true } },
      automationSetting: true,
    },
  });
}

export async function getCampaign({ id, companyId }) {
  const campaign = await prisma.recruitmentCampaign.findFirst({
    where: { id, companyId },
    include: {
      jobRequirements: true,
      criteria: { orderBy: { order: 'asc' } },
      automationSetting: true,
      _count: { select: { applications: true } },
    },
  });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');
  return campaign;
}

export async function createCampaign({ companyId, userId, data }) {
  if (!companyId) throw new HttpError(400, "L'utilisateur n'est rattaché à aucune entreprise");
  const { requiredSkills, desiredSkills, ...campaignData } = data;
  const campaign = await prisma.recruitmentCampaign.create({
    data: {
      ...campaignData,
      openAt: campaignData.openAt ? new Date(campaignData.openAt) : null,
      closeAt: campaignData.closeAt ? new Date(campaignData.closeAt) : null,
      companyId,
      createdById: userId,
      status: 'DRAFT',
    },
  });

  // Pré-remplissage automatique du profil + critères selon le poste (modifiables)
  const defaults = getDefaultsForTitle(campaignData.title);
  const criteria = defaults?.criteria || DEFAULT_CRITERIA;
  const finalRequired = Array.isArray(requiredSkills) && requiredSkills.length ? requiredSkills : (defaults?.requiredSkills || []);
  const finalDesired = Array.isArray(desiredSkills) && desiredSkills.length ? desiredSkills : (defaults?.desiredSkills || []);
  await prisma.jobRequirement.create({
    data: {
      campaignId: campaign.id,
      requiredSkills: finalRequired,
      desiredSkills: finalDesired,
      requiredEducation: defaults?.requiredEducation || [],
      minExperienceYears: defaults?.minExperienceYears ?? 0,
      languages: defaults?.languages || ['Français'],
      notes: defaults ? `Profil prérempli automatiquement pour le poste: ${campaignData.title}` : 'Profil par défaut à personnaliser.',
    },
  });
  await prisma.evaluationCriterion.createMany({
    data: criteria.map((c, idx) => ({ ...c, campaignId: campaign.id, order: idx })),
  });
  await prisma.automationSetting.create({
    data: {
      campaignId: campaign.id,
      mode: 'MANUAL',
      maxCandidates: 5,
      minScore: 0,
      requireValidation: true,
      autoSendConvocations: false,
      status: 'PENDING',
    },
  });

  await auditLog({ userId, campaignId: campaign.id, action: 'CAMPAIGN_CREATED', entityType: 'RecruitmentCampaign', entityId: campaign.id, details: { title: campaign.title, defaultsApplied: !!defaults } });
  return campaign;
}

export async function updateCampaign({ id, companyId, userId, data }) {
  await getCampaign({ id, companyId });
  const payload = { ...data };
  if (data.openAt !== undefined) payload.openAt = data.openAt ? new Date(data.openAt) : null;
  if (data.closeAt !== undefined) payload.closeAt = data.closeAt ? new Date(data.closeAt) : null;

  // RG01: profil de poste requis avant publication
  if (data.status === 'PUBLISHED' || data.status === 'OPEN') {
    const req = await prisma.jobRequirement.findUnique({ where: { campaignId: id } });
    if (!req) throw new HttpError(400, 'Un profil de poste (job requirements) est requis avant publication (RG01)');
  }

  const updated = await prisma.recruitmentCampaign.update({ where: { id }, data: payload });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_UPDATED', entityType: 'RecruitmentCampaign', entityId: id, details: data });
  return updated;
}

export async function publishCampaign({ id, companyId, userId }) {
  const campaign = await getCampaign({ id, companyId });
  // RG01
  if (!campaign.jobRequirements) {
    throw new HttpError(400, 'Profil de poste manquant. Complétez les exigences avant publication (RG01).');
  }
  // RG02/RG03: critères configurés et somme = 100
  const criteria = await prisma.evaluationCriterion.findMany({ where: { campaignId: id } });
  if (criteria.length === 0) throw new HttpError(400, 'Configurez les critères d\'évaluation avant publication (RG02).');
  const sum = criteria.reduce((s, c) => s + c.weight, 0);
  if (Math.abs(sum - 100) > 0.001) throw new HttpError(400, `La somme des pondérations doit être égale à 100% (actuel: ${sum}) (RG03).`);

  const updated = await prisma.recruitmentCampaign.update({
    where: { id },
    data: { status: 'PUBLISHED', publishedAt: new Date() },
  });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_PUBLISHED', entityType: 'RecruitmentCampaign', entityId: id });
  return updated;
}

export async function archiveCampaign({ id, companyId, userId }) {
  await getCampaign({ id, companyId });
  const updated = await prisma.recruitmentCampaign.update({ where: { id }, data: { status: 'ARCHIVED' } });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_ARCHIVED', entityType: 'RecruitmentCampaign', entityId: id });
  return updated;
}

export async function applyDefaults({ id, companyId, userId }) {
  const campaign = await getCampaign({ id, companyId });
  const defaults = getDefaultsForTitle(campaign.title);
  const criteria = defaults?.criteria || DEFAULT_CRITERIA;

  await prisma.$transaction(async (tx) => {
    await tx.jobRequirement.upsert({
      where: { campaignId: id },
      update: {
        requiredSkills: defaults?.requiredSkills || [],
        desiredSkills: defaults?.desiredSkills || [],
        requiredEducation: defaults?.requiredEducation || [],
        minExperienceYears: defaults?.minExperienceYears ?? 0,
        languages: defaults?.languages || ['Français'],
        notes: defaults ? `Profil prérempli automatiquement pour le poste: ${campaign.title}` : 'Profil par défaut à personnaliser.',
      },
      create: {
        campaignId: id,
        requiredSkills: defaults?.requiredSkills || [],
        desiredSkills: defaults?.desiredSkills || [],
        requiredEducation: defaults?.requiredEducation || [],
        minExperienceYears: defaults?.minExperienceYears ?? 0,
        languages: defaults?.languages || ['Français'],
        notes: defaults ? `Profil prérempli automatiquement pour le poste: ${campaign.title}` : 'Profil par défaut à personnaliser.',
      },
    });
    await tx.evaluationCriterion.deleteMany({ where: { campaignId: id } });
    await tx.evaluationCriterion.createMany({ data: criteria.map((c, idx) => ({ ...c, campaignId: id, order: idx })) });
    await tx.automationSetting.upsert({
      where: { campaignId: id },
      update: {},
      create: { campaignId: id, mode: 'MANUAL', maxCandidates: 5, minScore: 0, requireValidation: true, autoSendConvocations: false, status: 'PENDING' },
    });
  });

  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_DEFAULTS_APPLIED', entityType: 'RecruitmentCampaign', entityId: id, details: { title: campaign.title, defaultsApplied: !!defaults } });
  return getCampaign({ id, companyId });
}

export async function deleteCampaign({ id, companyId, userId }) {
  const campaign = await getCampaign({ id, companyId });
  await prisma.recruitmentCampaign.delete({ where: { id: campaign.id } });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_DELETED', entityType: 'RecruitmentCampaign', entityId: id, details: { title: campaign.title } });
  return { id };
}

export async function closeCampaign({ id, companyId, userId, analyzeNow = true }) {
  const campaign = await getCampaign({ id, companyId });
  if (['ANALYSIS_RUNNING', 'PRESELECTION_DONE', 'ARCHIVED'].includes(campaign.status)) {
    throw new HttpError(400, `La campagne ne peut pas être fermée depuis le statut ${campaign.status}.`);
  }
  const updated = await prisma.recruitmentCampaign.update({
    where: { id },
    data: { status: 'CLOSED', closeAt: new Date() },
  });
  await auditLog({ userId, campaignId: id, action: 'CAMPAIGN_CLOSED', entityType: 'RecruitmentCampaign', entityId: id, details: { closedAt: new Date().toISOString() } });

  if (analyzeNow) {
    try {
      const analysis = await runCampaignAnalysis({ companyId, campaignId: id, userId, force: false });
      return { campaign: { ...updated, status: 'PRESELECTION_DONE' }, analysis };
    } catch (err) {
      // La campagne est fermée même si l'analyse échoue (ex: pas de candidatures / critères manquants)
      await prisma.recruitmentCampaign.update({ where: { id }, data: { status: 'ANALYSIS_PENDING' } }).catch(() => {});
      return { campaign: { ...updated, status: 'ANALYSIS_PENDING' }, analysisError: err.message };
    }
  }
  return { campaign: updated };
}
