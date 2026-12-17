import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDist = path.resolve(__dirname, '../../frontend/dist');

import authRoutes from './modules/auth/auth.routes.js';
import campaignsRoutes from './modules/campaigns/campaigns.routes.js';
import criteriaRoutes from './modules/criteria/criteria.routes.js';
import { publicApplicationsRouter, adminApplicationsRouter } from './modules/applications/applications.routes.js';
import analysisRoutes from './modules/analysis/analysis.routes.js';
import automationRoutes from './modules/automation/automation.routes.js';
import emailsRoutes from './modules/emails/emails.routes.js';
import shortlistsRoutes from './modules/shortlists/shortlists.routes.js';
import dashboardRoutes from './modules/dashboard/dashboard.routes.js';

export const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: env.frontendUrl, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Fichiers uploadés (protégés en prod par un vrai stockage; ici simple)
app.use('/uploads', express.static(path.resolve(env.uploadDir)));

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'candidature-api' }));

// Public
app.use('/api/auth', authRoutes);
app.use('/api/public', publicApplicationsRouter);

// Admin (RH)
app.use('/api/campaigns', campaignsRoutes);
app.use('/api/campaigns', criteriaRoutes);
app.use('/api', adminApplicationsRouter);
app.use('/api', analysisRoutes);
app.use('/api', automationRoutes);
app.use('/api', emailsRoutes);
app.use('/api', shortlistsRoutes);
app.use('/api', dashboardRoutes);

// Serve frontend build (déploiement unique frontend+backend)
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    return res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);
