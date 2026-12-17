import nodemailer from 'nodemailer';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { HttpError } from '../../utils/httpError.js';
import { auditLog } from '../../utils/audit.js';

let transporter;
function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
  return transporter;
}

async function sendViaMailApi({ to, subject, text }) {
  const url = env.mail?.apiUrl || process.env.MAIL_API_URL;
  if (!url) throw new Error('MAIL_API_URL non configuré');
  const key = env.mail?.apiKey || process.env.MAIL_API_KEY || '';
  console.log('[mail] sending via API', { to, subject, url });
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(key ? { 'X-Api-Key': key } : {}),
    },
    body: JSON.stringify({
      to,
      subject,
      text,
      html: text.replace(/\n/g, '<br>'),
    }),
  });
  const data = await res.json().catch(() => ({}));
  console.log('[mail] API response', { status: res.status, data });
  if (!res.ok || data?.ok === false || data?.success === false) {
    throw new Error(data?.error || data?.message || `Mail API error ${res.status}`);
  }
  return { messageId: data?.id || data?.messageId || data?.data?.id || null, raw: data };
}

export function renderTemplate(template, variables) {
  const replace = (str) => String(str || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => variables[key] ?? '');
  return {
    subject: replace(template.subject),
    body: replace(template.body),
  };
}

export async function createTemplate({ companyId, campaignId, userId, data }) {
  if (campaignId) {
    const campaign = await prisma.recruitmentCampaign.findFirst({ where: { id: campaignId, companyId } });
    if (!campaign) throw new HttpError(404, 'Campagne introuvable');
  }
  const tpl = await prisma.emailTemplate.create({ data: { ...data, campaignId: campaignId || null } });
  await auditLog({ userId, campaignId, action: 'EMAIL_TEMPLATE_CREATED', entityType: 'EmailTemplate', entityId: tpl.id });
  return tpl;
}

export async function listTemplates({ companyId, campaignId }) {
  return prisma.emailTemplate.findMany({
    where: { OR: [{ campaignId }, { campaignId: null, isDefault: true }] },
    orderBy: { createdAt: 'desc' },
  });
}

export async function sendConvocations({ companyId, campaignId, userId, templateId, interview }) {
  const campaign = await prisma.recruitmentCampaign.findFirst({
    where: { id: campaignId, companyId },
    include: { company: true },
  });
  if (!campaign) throw new HttpError(404, 'Campagne introuvable');

  const shortlist = await prisma.shortlist.findFirst({
    where: { campaignId },
    orderBy: { createdAt: 'desc' },
    include: { items: { where: { status: 'SELECTED' }, include: { application: { include: { candidate: true } } } } },
  });
  if (!shortlist) throw new HttpError(400, 'Aucune présélection trouvée');
  if (!shortlist.isValidated) throw new HttpError(400, 'La présélection doit être validée avant envoi des convocations (RG11).');

  const template = await prisma.emailTemplate.findUnique({ where: { id: templateId } });
  if (!template) throw new HttpError(404, 'Modèle email introuvable');

  const results = [];
  for (const item of shortlist.items) {
    const app = item.application;
    const candidate = app.candidate;

    // RG09: éviter double envoi pour la même présélection/candidature
    const alreadySent = await prisma.emailLog.findFirst({
      where: { applicationId: app.id, status: { in: ['SENT', 'READY', 'PENDING'] }, templateId: template.id },
    });
    if (alreadySent) {
      results.push({ applicationId: app.id, email: candidate.email, status: 'SKIPPED_ALREADY_SENT' });
      continue;
    }

    const variables = {
      nom: candidate.lastName,
      prenom: candidate.firstName,
      poste: campaign.title,
      date_entretien: interview?.date || '',
      heure_entretien: interview?.time || '',
      lieu_entretien: interview?.location || '',
      nom_entreprise: campaign.company?.name || '',
    };
    const rendered = renderTemplate(template, variables);

    const log = await prisma.emailLog.create({
      data: {
        applicationId: app.id,
        templateId: template.id,
        toEmail: candidate.email,
        subject: rendered.subject,
        body: rendered.body,
        status: 'PENDING',
        metadata: { shortlistId: shortlist.id, variables },
      },
    });

    try {
      const mailApiUrl = env.mail?.apiUrl || process.env.MAIL_API_URL;
      console.log('[mail] preparing convocation', { applicationId: app.id, to: candidate.email, hasMailApi: !!mailApiUrl, hasSmtp: !!env.smtp.host });
      if (mailApiUrl) {
        const info = await sendViaMailApi({ to: candidate.email, subject: rendered.subject, text: rendered.body });
        await prisma.emailLog.update({
          where: { id: log.id },
          data: { status: 'SENT', sentAt: new Date(), providerMessageId: info.messageId || null, metadata: { ...(log.metadata || {}), provider: 'mail-api', response: info.raw } },
        });
        await prisma.application.update({ where: { id: app.id }, data: { status: 'CONVOCATION_SENT' } });
        console.log('[mail] sent', { to: candidate.email, messageId: info.messageId });
        results.push({ applicationId: app.id, email: candidate.email, status: 'SENT' });
        continue;
      }

      if (!env.smtp.host) {
        // Mode dev sans provider: on marque READY pour prévisualisation.
        console.warn('[mail] no provider configured, marking READY');
        await prisma.emailLog.update({ where: { id: log.id }, data: { status: 'READY', error: 'Aucun provider mail configuré (SMTP/MAIL_API_URL)' } });
        results.push({ applicationId: app.id, email: candidate.email, status: 'READY_NO_PROVIDER' });
        continue;
      }
      const info = await getTransporter().sendMail({
        from: env.smtp.from,
        to: candidate.email,
        subject: rendered.subject,
        text: rendered.body,
      });
      await prisma.emailLog.update({
        where: { id: log.id },
        data: { status: 'SENT', sentAt: new Date(), providerMessageId: info.messageId || null },
      });
      await prisma.application.update({ where: { id: app.id }, data: { status: 'CONVOCATION_SENT' } });
      results.push({ applicationId: app.id, email: candidate.email, status: 'SENT' });
    } catch (err) {
      console.error('[mail] send failed', { to: candidate.email, error: err.message });
      await prisma.emailLog.update({ where: { id: log.id }, data: { status: 'FAILED', error: err.message } });
      results.push({ applicationId: app.id, email: candidate.email, status: 'FAILED', error: err.message });
    }
  }

  await auditLog({
    userId, campaignId, action: 'CONVOCATIONS_SENT', entityType: 'Shortlist', entityId: shortlist.id,
    details: { templateId, total: results.length, sent: results.filter(r => r.status === 'SENT').length, failed: results.filter(r => r.status === 'FAILED').length },
  });

  return { shortlistId: shortlist.id, results };
}
