const Lead = require('../models/Lead');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const AppError = require('../utils/AppError');
const { resolveCampaignAttribution } = require('./campaignService');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeOptionalString = (val) => {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  return val;
};

const getManagedRepIds = async (managerId) => {
  const reps = await User.find({
    managerId,
    role: ROLES.SALES_REPRESENTATIVE,
  }).distinct('_id');
  return reps.map((id) => id.toString());
};

const validateRepAssignee = async (assignedTo, actor) => {
  if (assignedTo === null || assignedTo === undefined) return null;

  const rep = await User.findById(assignedTo);
  if (!rep || !rep.isActive || rep.role !== ROLES.SALES_REPRESENTATIVE) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'assignedTo must reference an active Sales Representative'
    );
  }

  if (
    actor.role === ROLES.SALES_MANAGER &&
    rep.managerId &&
    rep.managerId.toString() !== actor._id.toString()
  ) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Managers can only assign leads to Sales Representatives in their team'
    );
  }

  return rep._id;
};

const assertLeadAccess = async (lead, actor) => {
  if (actor.role === ROLES.ADMIN) return;

  const assigneeId = lead.assignedTo?._id?.toString() || lead.assignedTo?.toString() || null;

  if (actor.role === ROLES.SALES_REPRESENTATIVE) {
    if (assigneeId !== actor._id.toString()) {
      throw new AppError(403, 'FORBIDDEN', 'You can only access leads assigned to you');
    }
    return;
  }

  if (actor.role === ROLES.SALES_MANAGER) {
    if (assigneeId === null || assigneeId === actor._id.toString()) return;
    const managedRepIds = await getManagedRepIds(actor._id);
    if (!managedRepIds.includes(assigneeId)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Managers can only access leads within their managed team'
      );
    }
    return;
  }

  throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access leads');
};

const populateLeadQuery = (query) =>
  query
    .populate('companyId', 'name industry location status')
    .populate('contactId', 'firstName lastName email designation')
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email')
    .populate('notes.authorId', 'name email role');

const applyStatusTransition = async (lead, nextStatus, lostReason, actor = null) => {
  const prevStatus = lead.status;
  if (
    prevStatus === 'Converted' &&
    nextStatus !== 'Converted' &&
    actor?.role === ROLES.SALES_REPRESENTATIVE
  ) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      'Converted leads can only be reopened by a Sales Manager or Admin'
    );
  }
  lead.status = nextStatus;

  if (nextStatus === 'Converted') {
    if (prevStatus !== 'Converted' || !lead.convertedAt) {
      lead.convertedAt = new Date();
    }
    lead.lostReason = null;

    await Company.updateOne(
      { _id: lead.companyId, status: 'Prospect', isArchived: false },
      { $set: { status: 'Customer' } }
    );
  } else {
    lead.convertedAt = null;
    if (nextStatus === 'Lost') {
      if (lostReason !== undefined) {
        lead.lostReason = normalizeOptionalString(lostReason);
      }
    } else {
      lead.lostReason = null;
    }
  }
};

const listLeads = async (query, actor) => {
  const {
    page = 1,
    limit = 20,
    search = '',
    status,
    companyId,
    contactId,
    assignedTo,
    campaignId,
    source,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const filter = { isArchived: false };

  if (actor.role === ROLES.SALES_REPRESENTATIVE) {
    if (assignedTo && assignedTo !== actor._id.toString()) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Representatives can only view leads assigned to them'
      );
    }
    filter.assignedTo = actor._id;
  } else if (actor.role === ROLES.SALES_MANAGER) {
    const managedRepIds = await getManagedRepIds(actor._id);
    const allowedAssignees = [...managedRepIds, actor._id.toString()];

    if (assignedTo) {
      if (!allowedAssignees.includes(assignedTo)) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Requested assignee is outside your managed team'
        );
      }
      filter.assignedTo = assignedTo;
    } else {
      filter.$or = [
        { assignedTo: { $in: allowedAssignees } },
        { assignedTo: null },
      ];
    }
  } else if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  if (status) filter.status = status;
  if (companyId) filter.companyId = companyId;
  if (contactId) filter.contactId = contactId;
  if (campaignId) filter.campaignId = campaignId;
  if (source) filter.source = source;

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    const searchCondition = { title: safeRegex };
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, searchCondition];
      delete filter.$or;
    } else {
      filter.title = safeRegex;
    }
  }

  const direction = sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortBy]: direction, _id: -1 };
  const skip = (page - 1) * limit;

  const [leads, total] = await Promise.all([
    populateLeadQuery(Lead.find(filter)).sort(sort).skip(skip).limit(limit),
    Lead.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit) || 1;
  return {
    leads,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

const createLead = async (payload, actor) => {
  const [company, contact] = await Promise.all([
    Company.findById(payload.companyId),
    Contact.findById(payload.contactId),
  ]);

  if (!company || company.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found');
  }
  if (!contact || contact.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Contact not found');
  }
  if (contact.companyId.toString() !== company._id.toString()) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Selected contact does not belong to the selected company'
    );
  }

  let resolvedAssignedTo = null;
  if (actor.role === ROLES.SALES_REPRESENTATIVE) {
    if (company.assignedTo?.toString() !== actor._id.toString()) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Representatives can only create leads for assigned companies'
      );
    }
    if (payload.assignedTo && payload.assignedTo !== actor._id.toString()) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Representatives cannot assign leads to other users'
      );
    }
    resolvedAssignedTo = actor._id;
  } else {
    resolvedAssignedTo = await validateRepAssignee(payload.assignedTo, actor);
  }

  const lead = new Lead({
    companyId: company._id,
    contactId: contact._id,
    assignedTo: resolvedAssignedTo,
    title: normalizeOptionalString(payload.title) ?? `${company.name} Opportunity`,
    status: 'New',
    estimatedValue: payload.estimatedValue ?? 0,
    source: payload.source || 'Manual',
    campaignId: await resolveCampaignAttribution(company._id, payload.campaignId || null),
    createdBy: actor._id,
    isArchived: false,
  });

  if (payload.status && payload.status !== 'New') {
    await applyStatusTransition(lead, payload.status, null);
  }

  await lead.save();
  return populateLeadQuery(Lead.findById(lead._id));
};

const getLeadById = async (leadId, actor) => {
  const lead = await populateLeadQuery(Lead.findById(leadId));
  if (!lead || lead.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found');
  }

  await assertLeadAccess(lead, actor);
  return lead;
};

const updateLead = async (leadId, updates, actor) => {
  const lead = await Lead.findById(leadId);
  if (!lead || lead.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found');
  }

  await assertLeadAccess(lead, actor);

  if (updates.title !== undefined) lead.title = normalizeOptionalString(updates.title);
  if (updates.estimatedValue !== undefined) lead.estimatedValue = updates.estimatedValue;
  if (updates.source !== undefined) lead.source = updates.source;
  if (updates.campaignId !== undefined) {
    lead.campaignId = updates.campaignId
      ? await resolveCampaignAttribution(lead.companyId, updates.campaignId)
      : null;
  }
  if (updates.lostReason !== undefined && updates.status === undefined) {
    lead.lostReason = normalizeOptionalString(updates.lostReason);
  }

  if (updates.status !== undefined) {
    await applyStatusTransition(lead, updates.status, updates.lostReason, actor);
  }

  await lead.save();
  return populateLeadQuery(Lead.findById(lead._id));
};

const updateLeadStatus = async (leadId, { status, lostReason }, actor) => {
  const lead = await Lead.findById(leadId);
  if (!lead || lead.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found');
  }

  await assertLeadAccess(lead, actor);
  await applyStatusTransition(lead, status, lostReason, actor);
  await lead.save();

  return populateLeadQuery(Lead.findById(lead._id));
};

const assignLead = async (leadId, assignedTo, actor) => {
  const lead = await Lead.findById(leadId);
  if (!lead || lead.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found');
  }

  await assertLeadAccess(lead, actor);
  lead.assignedTo = await validateRepAssignee(assignedTo, actor);
  await lead.save();

  return populateLeadQuery(Lead.findById(lead._id));
};

const addLeadNote = async (leadId, { body }, actor) => {
  const lead = await Lead.findById(leadId);
  if (!lead || lead.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found');
  }

  await assertLeadAccess(lead, actor);

  if (lead.notes.length >= 100) {
    throw new AppError(409, 'CONFLICT', 'Lead has reached the maximum limit of 100 notes');
  }

  lead.notes.push({
    body,
    authorId: actor._id,
    createdAt: new Date(),
  });

  await lead.save();
  return populateLeadQuery(Lead.findById(lead._id));
};

const archiveLead = async (leadId, actor) => {
  const lead = await Lead.findById(leadId);
  if (!lead) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found');
  }
  if (lead.isArchived) {
    throw new AppError(409, 'CONFLICT', 'Lead is already archived');
  }

  await assertLeadAccess(lead, actor);

  lead.isArchived = true;
  lead.archivedAt = new Date();
  await lead.save();

  return {
    _id: lead._id,
    isArchived: lead.isArchived,
  };
};

module.exports = {
  listLeads,
  createLead,
  getLeadById,
  updateLead,
  updateLeadStatus,
  assignLead,
  addLeadNote,
  archiveLead,
};
