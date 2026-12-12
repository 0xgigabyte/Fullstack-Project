const User = require('../models/User');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Activity = require('../models/Activity');
const { ROLES } = require('../constants/roles');

const OPEN_LEAD_STAGES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation'];

const computeLeadSummary = (leadsByStatusRows) => {
  let totalLeads = 0;
  let openLeads = 0;
  let convertedLeads = 0;
  let revenuePipeline = 0;

  for (const row of leadsByStatusRows) {
    totalLeads += row.count;
    if (row._id === 'Converted') {
      convertedLeads += row.count;
    }
    if (OPEN_LEAD_STAGES.includes(row._id)) {
      openLeads += row.count;
      revenuePipeline += row.value || 0;
    }
  }

  const conversionRate =
    totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(2)) : 0;

  return {
    totalLeads,
    openLeads,
    convertedLeads,
    conversionRate,
    revenuePipeline,
    leadsByStatus: leadsByStatusRows.map((row) => ({
      status: row._id,
      count: row.count,
      value: row.value || 0,
    })),
  };
};

const getAdminDashboard = async () => {
  const [
    roleDistributionRows,
    mustChangePasswordCount,
    totalCompanies,
    highIntentAccounts,
    totalContacts,
    totalActivities,
    leadsByStatusRows,
    highIntentCompanies,
    recentActivities,
  ] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: '$role',
          total: { $sum: 1 },
          active: { $sum: { $cond: ['$isActive', 1, 0] } },
          inactive: { $sum: { $cond: ['$isActive', 0, 1] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    User.countDocuments({ mustChangePassword: true, isActive: true }),
    Company.countDocuments({ isArchived: false }),
    Company.countDocuments({ isArchived: false, intentScore: { $gte: 70 } }),
    Contact.countDocuments({ isArchived: false }),
    Activity.countDocuments({ entryType: 'Event' }),
    Lead.aggregate([
      { $match: { isArchived: false } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          value: { $sum: '$estimatedValue' },
        },
      },
    ]),
    Company.find({ isArchived: false, intentScore: { $gte: 70 } })
      .select('name industry location intentScore intentLevel assignedTo lastActivityAt')
      .populate('assignedTo', 'name')
      .sort({ intentScore: -1, lastActivityAt: -1 })
      .limit(5),
    Activity.find({ entryType: 'Event' })
      .populate('companyId', 'name intentScore intentLevel')
      .sort({ occurredAt: -1 })
      .limit(6),
  ]);

  const roleDistribution = roleDistributionRows.map((r) => ({
    role: r._id,
    total: r.total,
    active: r.active,
    inactive: r.inactive,
  }));
  const totalUsers = roleDistribution.reduce((acc, r) => acc + r.total, 0);
  const activeUsers = roleDistribution.reduce((acc, r) => acc + r.active, 0);
  const inactiveUsers = roleDistribution.reduce((acc, r) => acc + r.inactive, 0);

  const pipeline = computeLeadSummary(leadsByStatusRows);

  return {
    role: ROLES.ADMIN,
    users: {
      totalUsers,
      activeUsers,
      inactiveUsers,
      mustChangePasswordCount,
      roleDistribution,
    },
    overview: {
      totalCompanies,
      highIntentAccounts,
      totalContacts,
      totalActivities,
      ...pipeline,
    },
    highIntentCompanies,
    recentActivities,
    moduleAvailability: {
      campaigns: { available: false, reason: 'Campaign Management module is not yet implemented.' },
      tasks: { available: false, reason: 'Tasks and Notifications module is not yet implemented.' },
    },
  };
};

const getSalesManagerDashboard = async (actor) => {
  const managedReps = await User.find({
    managerId: actor._id,
    role: ROLES.SALES_REPRESENTATIVE,
    isActive: true,
  })
    .select('name email')
    .sort({ name: 1 });

  const repIds = managedReps.map((r) => r._id);
  const teamLeadScope = {
    isArchived: false,
    $or: [{ assignedTo: { $in: [...repIds, actor._id] } }, { assignedTo: null }],
  };
  const teamCompanyScope = {
    isArchived: false,
    $or: [{ assignedTo: { $in: repIds } }, { assignedTo: null }],
  };

  const [
    leadsByStatusRows,
    repLeadAgg,
    repCompanyAgg,
    teamCompaniesCount,
    unassignedCompaniesCount,
    highIntentCompanies,
  ] = await Promise.all([
    Lead.aggregate([
      { $match: teamLeadScope },
      { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$estimatedValue' } } },
    ]),
    Lead.aggregate([
      { $match: { isArchived: false, assignedTo: { $in: repIds } } },
      {
        $group: {
          _id: '$assignedTo',
          totalLeads: { $sum: 1 },
          openLeads: {
            $sum: { $cond: [{ $in: ['$status', OPEN_LEAD_STAGES] }, 1, 0] },
          },
          convertedLeads: {
            $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] },
          },
          pipelineValue: {
            $sum: {
              $cond: [{ $in: ['$status', OPEN_LEAD_STAGES] }, '$estimatedValue', 0],
            },
          },
        },
      },
    ]),
    Company.aggregate([
      { $match: { isArchived: false, assignedTo: { $in: repIds } } },
      { $group: { _id: '$assignedTo', assignedCompanies: { $sum: 1 } } },
    ]),
    Company.countDocuments({ isArchived: false, assignedTo: { $in: repIds } }),
    Company.countDocuments({ isArchived: false, assignedTo: null }),
    Company.find({ ...teamCompanyScope, intentScore: { $gte: 70 } })
      .select('name industry intentScore intentLevel assignedTo')
      .populate('assignedTo', 'name')
      .sort({ intentScore: -1 })
      .limit(5),
  ]);

  const leadMap = new Map(repLeadAgg.map((r) => [r._id.toString(), r]));
  const compMap = new Map(repCompanyAgg.map((r) => [r._id.toString(), r.assignedCompanies]));

  const repPerformance = managedReps.map((rep) => {
    const id = rep._id.toString();
    const l = leadMap.get(id) || {};
    return {
      userId: rep._id,
      name: rep.name,
      email: rep.email,
      assignedCompanies: compMap.get(id) || 0,
      totalLeads: l.totalLeads || 0,
      openLeads: l.openLeads || 0,
      convertedLeads: l.convertedLeads || 0,
      pipelineValue: l.pipelineValue || 0,
    };
  });

  const pipeline = computeLeadSummary(leadsByStatusRows);
  const unassignedLeadsCount = await Lead.countDocuments({
    isArchived: false,
    assignedTo: null,
  });

  return {
    role: ROLES.SALES_MANAGER,
    teamSummary: {
      teamRepsCount: managedReps.length,
      teamCompaniesCount,
      unassignedCompaniesCount,
      unassignedLeadsCount,
      highIntentCount: highIntentCompanies.length,
      ...pipeline,
    },
    repPerformance,
    highIntentCompanies,
    moduleAvailability: {
      tasks: { available: false, reason: 'Follow-up tasks and reminders are not yet implemented.' },
    },
  };
};

const getSalesRepDashboard = async (actor) => {
  const assignedCompanies = await Company.find({
    assignedTo: actor._id,
    isArchived: false,
  })
    .select('name industry location status intentScore intentLevel lastActivityAt')
    .sort({ intentScore: -1, lastActivityAt: -1 });

  const assignedCompanyIds = assignedCompanies.map((c) => c._id);

  const [leadsByStatusRows, recentActivities] = await Promise.all([
    Lead.aggregate([
      { $match: { isArchived: false, assignedTo: actor._id } },
      { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$estimatedValue' } } },
    ]),
    assignedCompanyIds.length > 0
      ? Activity.find({ companyId: { $in: assignedCompanyIds }, entryType: 'Event' })
          .populate('companyId', 'name intentScore intentLevel')
          .sort({ occurredAt: -1 })
          .limit(6)
      : [],
  ]);

  const pipeline = computeLeadSummary(leadsByStatusRows);
  const highIntentAssignedCount = assignedCompanies.filter((c) => c.intentScore >= 70).length;

  return {
    role: ROLES.SALES_REPRESENTATIVE,
    personalSummary: {
      assignedCompaniesCount: assignedCompanies.length,
      highIntentAssignedCount,
      ...pipeline,
    },
    assignedCompanies: assignedCompanies.slice(0, 6),
    recentActivities,
    moduleAvailability: {
      tasks: { available: false, reason: 'Follow-up tasks and reminders will appear once Module 8 is implemented.' },
    },
  };
};

const getMarketingDashboard = async () => {
  const [
    totalCompanies,
    totalContacts,
    totalActivities,
    intentDistributionRows,
    companiesByIndustryRows,
    topEngagedCompanies,
    recentActivities,
  ] = await Promise.all([
    Company.countDocuments({ isArchived: false }),
    Contact.countDocuments({ isArchived: false }),
    Activity.countDocuments({ entryType: 'Event' }),
    Company.aggregate([
      { $match: { isArchived: false } },
      { $group: { _id: '$intentLevel', count: { $sum: 1 } } },
    ]),
    Company.aggregate([
      { $match: { isArchived: false } },
      {
        $group: {
          _id: '$industry',
          count: { $sum: 1 },
          avgIntentScore: { $avg: '$intentScore' },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 8 },
    ]),
    Company.find({ isArchived: false })
      .select('name industry location companySize status intentScore intentLevel lastActivityAt')
      .sort({ intentScore: -1, lastActivityAt: -1 })
      .limit(6),
    Activity.find({ entryType: 'Event' })
      .populate('companyId', 'name industry intentScore intentLevel')
      .sort({ occurredAt: -1 })
      .limit(6),
  ]);

  const intentMap = new Map(intentDistributionRows.map((r) => [r._id, r.count]));

  return {
    role: ROLES.MARKETING_MANAGER,
    intelligence: {
      totalCompanies,
      totalContacts,
      totalActivities,
      highIntentAccounts: intentMap.get('High') || 0,
      mediumIntentAccounts: intentMap.get('Medium') || 0,
      lowIntentAccounts: intentMap.get('Low') || 0,
    },
    companiesByIndustry: companiesByIndustryRows.map((row) => ({
      industry: row._id,
      count: row.count,
      avgIntentScore: Math.round(row.avgIntentScore || 0),
    })),
    topEngagedCompanies,
    recentActivities,
    moduleAvailability: {
      campaigns: {
        available: false,
        reason: 'Campaign management, target audiences, and campaign conversion analytics are not yet implemented.',
      },
    },
  };
};

const getDashboardAnalytics = async (actor) => {
  switch (actor.role) {
    case ROLES.ADMIN:
      return getAdminDashboard();
    case ROLES.SALES_MANAGER:
      return getSalesManagerDashboard(actor);
    case ROLES.SALES_REPRESENTATIVE:
      return getSalesRepDashboard(actor);
    case ROLES.MARKETING_MANAGER:
      return getMarketingDashboard();
    default:
      return getSalesRepDashboard(actor);
  }
};

module.exports = {
  getDashboardAnalytics,
};
