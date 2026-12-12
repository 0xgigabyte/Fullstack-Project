const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Activity = require('../models/Activity');
const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const AppError = require('../utils/AppError');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeWebsite = (website) => {
  if (website === undefined) return undefined;
  if (website === null || website === '') return null;
  return website;
};

const validateSalesRepAssignment = async (assignedToId, actor) => {
  if (assignedToId === null || assignedToId === undefined) return null;

  const rep = await User.findById(assignedToId);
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
      'Sales Managers can only assign companies to Sales Representatives in their team'
    );
  }

  return rep._id;
};

const listCompanies = async (query, actor) => {
  const {
    page = 1,
    limit = 20,
    search = '',
    industry,
    location,
    companySize,
    status,
    intentLevel,
    minEmployeeCount,
    maxEmployeeCount,
    assignedTo,
    includeArchived = false,
    sortBy = 'intentScore',
    sortOrder = 'desc',
  } = query;

  if (includeArchived && actor.role !== ROLES.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Only Admin users can view archived companies');
  }

  if (
    minEmployeeCount !== undefined &&
    maxEmployeeCount !== undefined &&
    minEmployeeCount > maxEmployeeCount
  ) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'minEmployeeCount cannot exceed maxEmployeeCount'
    );
  }

  const filter = {};
  if (!includeArchived) {
    filter.isArchived = false;
  }

  if (actor.role === ROLES.SALES_REPRESENTATIVE) {
    if (assignedTo && assignedTo !== actor._id.toString()) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales Representatives can only view companies assigned to them'
      );
    }
    filter.assignedTo = actor._id;
  } else if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  if (industry) {
    filter.industry = new RegExp(`^${escapeRegex(industry)}$`, 'i');
  }
  if (location) {
    filter.location = new RegExp(escapeRegex(location), 'i');
  }
  if (companySize) filter.companySize = companySize;
  if (status) filter.status = status;
  if (intentLevel) filter.intentLevel = intentLevel;

  if (minEmployeeCount !== undefined || maxEmployeeCount !== undefined) {
    filter.employeeCount = {};
    if (minEmployeeCount !== undefined) filter.employeeCount.$gte = minEmployeeCount;
    if (maxEmployeeCount !== undefined) filter.employeeCount.$lte = maxEmployeeCount;
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: safeRegex }, { industry: safeRegex }, { location: safeRegex }];
  }

  const direction = sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortBy]: direction, _id: -1 };
  const skip = (page - 1) * limit;

  const [companies, total] = await Promise.all([
    Company.find(filter)
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Company.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit) || 1;
  return {
    companies,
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

const createCompany = async (payload, actor) => {
  if (payload.assignedTo && actor.role === ROLES.MARKETING_MANAGER) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Only Admin or Sales Manager can assign companies to Sales Representatives'
    );
  }

  const resolvedAssignedTo = await validateSalesRepAssignment(payload.assignedTo, actor);

  const created = await Company.create({
    name: payload.name,
    website: normalizeWebsite(payload.website),
    industry: payload.industry,
    location: payload.location,
    employeeCount: payload.employeeCount ?? null,
    annualRevenue: payload.annualRevenue ?? null,
    companySize: payload.companySize,
    status: payload.status || 'Prospect',
    intentScore: 0,
    intentLevel: 'Low',
    lastActivityAt: null,
    assignedTo: resolvedAssignedTo,
    createdBy: actor._id,
    isArchived: false,
  });

  return Company.findById(created._id)
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email');
};

const getCompanyById = async (companyId, actor, query = {}) => {
  const { includeArchived = false } = query;
  if (includeArchived && actor.role !== ROLES.ADMIN) {
    throw new AppError(403, 'FORBIDDEN', 'Only Admin users can view archived companies');
  }

  const company = await Company.findById(companyId)
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email')
    .populate('archivedBy', 'name email');

  if (!company || (company.isArchived && !includeArchived)) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found');
  }

  if (actor.role === ROLES.SALES_REPRESENTATIVE) {
    const ownerId = company.assignedTo?._id?.toString() || company.assignedTo?.toString();
    if (ownerId !== actor._id.toString()) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this company');
    }
  }

  const [contactsCount, openLeadsCount, activitiesCount] = await Promise.all([
    Contact.countDocuments({ companyId: company._id, isArchived: false }),
    Lead.countDocuments({
      companyId: company._id,
      isArchived: false,
      status: { $nin: ['Converted', 'Lost'] },
    }),
    Activity.countDocuments({ companyId: company._id, entryType: 'Event' }),
  ]);

  return {
    company,
    summary: {
      contactsCount,
      openLeadsCount,
      activitiesCount,
    },
  };
};

const updateCompany = async (companyId, updates) => {
  const company = await Company.findById(companyId);
  if (!company || company.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found');
  }

  if (updates.name !== undefined) company.name = updates.name;
  if (updates.website !== undefined) company.website = normalizeWebsite(updates.website);
  if (updates.industry !== undefined) company.industry = updates.industry;
  if (updates.location !== undefined) company.location = updates.location;
  if (updates.employeeCount !== undefined) company.employeeCount = updates.employeeCount;
  if (updates.annualRevenue !== undefined) company.annualRevenue = updates.annualRevenue;
  if (updates.companySize !== undefined) company.companySize = updates.companySize;
  if (updates.status !== undefined) company.status = updates.status;

  await company.save();

  return Company.findById(company._id)
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email');
};

const assignCompany = async (companyId, assignedTo, actor) => {
  const company = await Company.findById(companyId);
  if (!company || company.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found');
  }

  company.assignedTo = await validateSalesRepAssignment(assignedTo, actor);
  await company.save();

  return Company.findById(company._id)
    .populate('assignedTo', 'name email role')
    .populate('createdBy', 'name email');
};

const archiveCompany = async (companyId, actor) => {
  const company = await Company.findById(companyId);
  if (!company) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found');
  }
  if (company.isArchived) {
    throw new AppError(409, 'CONFLICT', 'Company is already archived');
  }

  company.isArchived = true;
  company.archivedAt = new Date();
  company.archivedBy = actor._id;
  await company.save();

  return {
    _id: company._id,
    isArchived: company.isArchived,
    archivedAt: company.archivedAt,
  };
};

module.exports = {
  listCompanies,
  createCompany,
  getCompanyById,
  updateCompany,
  assignCompany,
  archiveCompany,
};
