import { Router } from 'express';
import { prisma } from '../../config/prisma.js';
import { authenticate, authorize } from '../../middlewares/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, authorize('ADMIN', 'RH'));

router.get('/dashboard/summary', asyncHandler(async (req, res) => {
  const companyId = req.user.companyId;
  const campaignWhere = { companyId };

  const [activeCampaigns, totalApplications, analyzed, pending, preselected, convocationsSent, emailFailures, campaigns] = await Promise.all([
    prisma.recruitmentCampaign.count({ where: { ...campaignWhere, status: { in: ['PUBLISHED', 'OPEN', 'ANALYSIS_PENDING', 'ANALYSIS_RUNNING'] } } }),
    prisma.application.count({ where: { campaign: campaignWhere } }),
    prisma.application.count({ where: { campaign: campaignWhere, status: { in: ['ANALYZED', 'PRESELECTED', 'CONVOCATION_PENDING', 'CONVOCATION_SENT', 'CONFIRMED'] } } }),
    prisma.application.count({ where: { campaign: campaignWhere, status: { in: ['RECEIVED', 'INCOMPLETE'] } } }),
    prisma.application.count({ where: { campaign: campaignWhere, status: { in: ['PRESELECTED', 'CONVOCATION_PENDING', 'CONVOCATION_SENT', 'CONFIRMED'] } } }),
    prisma.emailLog.count({ where: { status: 'SENT', application: { campaign: campaignWhere } } }),
    prisma.emailLog.count({ where: { status: 'FAILED', application: { campaign: campaignWhere } } }),
    prisma.recruitmentCampaign.findMany({
      where: campaignWhere,
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        _count: { select: { applications: true, shortlists: true } },
        automationSetting: { select: { mode: true, status: true, scheduledAt: true } },
      },
    }),
  ]);

  res.json({
    data: {
      stats: { activeCampaigns, totalApplications, analyzed, pending, preselected, convocationsSent, emailFailures },
      recentCampaigns: campaigns,
    },
  });
}));

export default router;
