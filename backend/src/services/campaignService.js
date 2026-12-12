const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const AppError = require('../utils/AppError');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const sameId = (a, b) => String(a?._id || a) === String(b?._id || b);
const assertCanManage = (campaign, actor) => {
  if (actor.role !== 'Admin' && !sameId(campaign.createdBy, actor._id)) {
    throw new AppError(403, 'FORBIDDEN', 'You can only manage campaigns you created');
  }
};
const getCampaign = async (id) => {
  const campaign = await Campaign.findOne({ _id: id, isArchived: false }).populate('createdBy', 'name email');
  if (!campaign) throw new AppError(404, 'NOT_FOUND', 'Campaign not found');
  return campaign;
};
const criteriaFilter = (campaign) => {
  const filter = { isArchived: false, intentScore: { $gte: campaign.minimumIntentScore || 0 } };
  if (campaign.targetIndustry) filter.industry = new RegExp(`^${escapeRegex(campaign.targetIndustry)}$`, 'i');
  if (campaign.targetLocation) filter.location = new RegExp(escapeRegex(campaign.targetLocation), 'i');
  if (campaign.targetCompanySizes?.length) filter.companySize = { $in: campaign.targetCompanySizes };
  return filter;
};
const membershipRows = (campaignId, companyIds, actor, selectionType) => companyIds.map((company) => ({
  updateOne: {
    filter: { campaignId, companyId: company._id },
    update: { $setOnInsert: {
      campaignId,
      companyId: company._id,
      selectionType,
      intentScoreAtTargeting: company.intentScore || 0,
      addedBy: actor._id,
    } },
    upsert: true,
  },
}));

const listCampaigns = async (query, actor) => {
  const { page = 1, limit = 20, search = '', status, targetIndustry, targetLocation, includeArchived = false, sortBy = 'createdAt', sortOrder = 'desc' } = query;
  const filter = {};
  if (!includeArchived || actor.role !== 'Admin') filter.isArchived = false;
  if (actor.role !== 'Admin') filter.createdBy = actor._id;
  if (status) filter.status = status;
  if (targetIndustry) filter.targetIndustry = new RegExp(escapeRegex(targetIndustry), 'i');
  if (targetLocation) filter.targetLocation = new RegExp(escapeRegex(targetLocation), 'i');
  if (search) filter.name = new RegExp(escapeRegex(search), 'i');
  const [campaigns, total] = await Promise.all([
    Campaign.find(filter).populate('createdBy', 'name').sort({ [sortBy]: sortOrder === 'asc' ? 1 : -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
    Campaign.countDocuments(filter),
  ]);
  return { campaigns, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1, hasNextPage: page * limit < total, hasPrevPage: page > 1 } };
};

const createCampaign = async (payload, actor) => {
  const campaign = new Campaign({ ...payload, status: 'Draft', createdBy: actor._id });
  if (!payload.autoPopulateTargets) {
    await campaign.save();
    return { campaign, targetedAccountsCount: 0 };
  }
  const session = await Campaign.startSession();
  let targetedAccountsCount = 0;
  try {
    await session.withTransaction(async () => {
      await campaign.save({ session });
      const companies = await Company.find(criteriaFilter(campaign)).select('_id intentScore').session(session);
      if (companies.length) {
        await CampaignAccount.insertMany(membershipRows(campaign._id, companies, actor, 'CriteriaMatch').map((op) => op.updateOne.update.$setOnInsert), { session, ordered: false });
      }
      targetedAccountsCount = companies.length;
    });
  } finally {
    await session.endSession();
  }
  return { campaign, targetedAccountsCount };
};

const getMetrics = async (campaignId) => {
  const memberships = await CampaignAccount.find({ campaignId }).select('companyId');
  const companyIds = memberships.map((row) => row.companyId);
  const [targetedContacts, enquiries, convertedLeads] = await Promise.all([
    Contact.countDocuments({ companyId: { $in: companyIds }, isArchived: false }),
    Lead.countDocuments({ campaignId, isArchived: false }),
    Lead.countDocuments({ campaignId, isArchived: false, status: 'Converted' }),
  ]);
  return {
    totalTargetedCompanies: memberships.length,
    totalTargetedContacts: targetedContacts,
    enquiriesCount: enquiries,
    convertedLeadsCount: convertedLeads,
    conversionRate: enquiries ? Number(((convertedLeads / enquiries) * 100).toFixed(2)) : 0,
    unavailableMetrics: ['email delivery', 'advertising spend', 'impressions', 'engagement'],
  };
};

const getCampaignDetails = async (id, actor) => {
  const campaign = await getCampaign(id);
  assertCanManage(campaign, actor);
  return { campaign, performance: await getMetrics(campaign._id) };
};

const updateCampaign = async (id, updates, actor) => {
  const campaign = await getCampaign(id);
  assertCanManage(campaign, actor);
  if (campaign.status === 'Completed') throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Completed campaigns cannot be edited');
  const allowed = ['name', 'description', 'targetIndustry', 'targetLocation', 'targetCompanySizes', 'minimumIntentScore', 'startDate', 'endDate', 'targetLeadGoal'];
  for (const key of allowed) if (updates[key] !== undefined) campaign[key] = updates[key];
  await campaign.save();
  return campaign;
};

const setCampaignStatus = async (id, status, actor) => {
  const campaign = await getCampaign(id);
  assertCanManage(campaign, actor);
  const valid = campaign.status === status || (campaign.status === 'Draft' && ['Active', 'Completed'].includes(status)) || (campaign.status === 'Active' && status === 'Completed');
  if (!valid) throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Campaign status cannot be changed to that value');
  campaign.status = status;
  await campaign.save();
  return campaign;
};

const listAccounts = async (id, query, actor) => {
  const campaign = await getCampaign(id);
  assertCanManage(campaign, actor);
  const { page = 1, limit = 20, search = '' } = query;
  const companyMatch = { 'company.isArchived': { $ne: true } };
  if (search) companyMatch['company.name'] = new RegExp(escapeRegex(search), 'i');
  const [result] = await CampaignAccount.aggregate([
    { $match: { campaignId: campaign._id } },
    { $lookup: { from: 'companies', localField: 'companyId', foreignField: '_id', as: 'company' } },
    { $unwind: '$company' },
    { $match: companyMatch },
    { $facet: {
      data: [
        { $sort: { createdAt: -1, _id: -1 } }, { $skip: (page - 1) * limit }, { $limit: limit },
        { $lookup: { from: 'leads', let: { campaignId: '$campaignId', companyId: '$companyId' }, pipeline: [
          { $match: { $expr: { $and: [ { $eq: ['$campaignId', '$$campaignId'] }, { $eq: ['$companyId', '$$companyId'] }, { $eq: ['$isArchived', false] } ] } } },
          { $group: { _id: null, total: { $sum: 1 }, converted: { $sum: { $cond: [{ $eq: ['$status', 'Converted'] }, 1, 0] } } } },
        ], as: 'leadStats' } },
        { $addFields: {
          companyId: '$company',
          attributedLeadsCount: { $ifNull: [{ $arrayElemAt: ['$leadStats.total', 0] }, 0] },
          convertedLeadsCount: { $ifNull: [{ $arrayElemAt: ['$leadStats.converted', 0] }, 0] },
        } },
        { $project: { company: 0, leadStats: 0 } },
      ],
      count: [{ $count: 'total' }],
    } },
  ]);
  const items = result?.data || [];
  const total = result?.count[0]?.total || 0;
  return { accounts: items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1, hasNextPage: page * limit < total, hasPrevPage: page > 1 } };
};

const addAccounts = async (id, { mode, companyIds = [] }, actor) => {
  const campaign = await getCampaign(id);
  assertCanManage(campaign, actor);
  if (campaign.status === 'Completed') throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Completed campaign audiences are locked');
  const companies = mode === 'criteria'
    ? await Company.find(criteriaFilter(campaign)).select('_id intentScore')
    : await Company.find({ _id: { $in: companyIds }, isArchived: false }).select('_id intentScore');
  if (mode === 'manual' && companies.length !== new Set(companyIds.map(String)).size) {
    throw new AppError(400, 'VALIDATION_ERROR', 'One or more selected companies do not exist or are archived');
  }
  let addedCount = 0;
  if (companies.length) {
    try {
      const write = await CampaignAccount.bulkWrite(membershipRows(campaign._id, companies, actor, mode === 'criteria' ? 'CriteriaMatch' : 'ManualSelection'), { ordered: false });
      addedCount = write.upsertedCount;
    } catch (error) {
      if (error.code !== 11000 && !error.writeErrors?.every((item) => item.code === 11000)) throw error;
      addedCount = error.result?.upsertedCount || 0;
    }
  }
  const totalTargetedCompanies = await CampaignAccount.countDocuments({ campaignId: campaign._id });
  return { addedCount, totalTargetedCompanies };
};

const removeAccount = async (id, companyId, actor) => {
  const campaign = await getCampaign(id);
  assertCanManage(campaign, actor);
  if (campaign.status === 'Completed') throw new AppError(409, 'INVALID_STATE_TRANSITION', 'Completed campaign audiences are locked');
  const result = await CampaignAccount.deleteOne({ campaignId: campaign._id, companyId });
  if (!result.deletedCount) throw new AppError(404, 'NOT_FOUND', 'Campaign audience company not found');
};

const archiveCampaign = async (id, actor) => {
  const campaign = await getCampaign(id);
  assertCanManage(campaign, actor);
  campaign.isArchived = true;
  campaign.archivedAt = new Date();
  await campaign.save();
  return { _id: campaign._id, isArchived: true };
};

const resolveCampaignAttribution = async (companyId, selectedCampaignId = null) => {
  const now = new Date();
  if (selectedCampaignId) {
    const campaign = await Campaign.findOne({ _id: selectedCampaignId, status: 'Active', isArchived: false, startDate: { $lte: now }, endDate: { $gte: now } });
    if (!campaign || !(await CampaignAccount.exists({ campaignId: campaign._id, companyId }))) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Selected campaign is not active for this company');
    }
    return campaign._id;
  }
  const memberships = await CampaignAccount.find({ companyId })
    .populate({ path: 'campaignId', match: { status: 'Active', isArchived: false, startDate: { $lte: now }, endDate: { $gte: now } } });
  const active = memberships.map((item) => item.campaignId).filter(Boolean)
    .sort((a, b) => b.startDate - a.startDate);
  return active[0]?._id || null;
};

module.exports = { listCampaigns, createCampaign, getCampaignDetails, updateCampaign, setCampaignStatus, listAccounts, addAccounts, removeAccount, archiveCampaign, resolveCampaignAttribution };
