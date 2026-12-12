const Contact = require('../models/Contact');
const Company = require('../models/Company');
const Lead = require('../models/Lead');
const { ROLES } = require('../constants/roles');
const AppError = require('../utils/AppError');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeOptionalString = (val) => {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  return val;
};

const listContacts = async (query, actor) => {
  const {
    page = 1,
    limit = 20,
    search = '',
    companyId,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const filter = { isArchived: false };

  if (actor.role === ROLES.SALES_REPRESENTATIVE) {
    const assignedCompanies = await Company.find({
      assignedTo: actor._id,
      isArchived: false,
    }).select('_id');
    const assignedIds = assignedCompanies.map((c) => c._id.toString());

    if (companyId) {
      if (!assignedIds.includes(companyId)) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Sales Representatives can only view contacts for assigned companies'
        );
      }
      filter.companyId = companyId;
    } else {
      filter.companyId = { $in: assignedCompanies.map((c) => c._id) };
    }
  } else {
    const activeCompanyIds = await Company.find({ isArchived: false }).distinct('_id');
    if (companyId) {
      const targetExists = activeCompanyIds.some((id) => id.toString() === companyId);
      if (!targetExists) {
        throw new AppError(404, 'NOT_FOUND', 'Company not found');
      }
      filter.companyId = companyId;
    } else {
      filter.companyId = { $in: activeCompanyIds };
    }
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { firstName: safeRegex },
      { lastName: safeRegex },
      { email: safeRegex },
      { designation: safeRegex },
    ];
  }

  const direction = sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortBy]: direction, _id: -1 };
  const skip = (page - 1) * limit;

  const [contacts, total] = await Promise.all([
    Contact.find(filter)
      .populate('companyId', 'name industry location')
      .populate('createdBy', 'name email')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Contact.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit) || 1;
  return {
    contacts,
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

const createContact = async (payload, actor) => {
  const company = await Company.findById(payload.companyId);
  if (!company || company.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found');
  }

  if (
    actor.role === ROLES.SALES_REPRESENTATIVE &&
    company.assignedTo?.toString() !== actor._id.toString()
  ) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only add contacts to assigned companies'
    );
  }

  const existing = await Contact.findOne({
    companyId: payload.companyId,
    email: payload.email,
  });
  if (existing) {
    throw new AppError(
      409,
      'CONFLICT',
      'A contact with this email already exists for the selected company'
    );
  }

  const created = await Contact.create({
    companyId: payload.companyId,
    firstName: payload.firstName,
    lastName: payload.lastName,
    email: payload.email,
    phone: normalizeOptionalString(payload.phone) ?? null,
    designation: normalizeOptionalString(payload.designation) ?? null,
    createdBy: actor._id,
    isArchived: false,
  });

  return Contact.findById(created._id)
    .populate('companyId', 'name industry location')
    .populate('createdBy', 'name email');
};

const getContactById = async (contactId, actor) => {
  const contact = await Contact.findById(contactId)
    .populate('companyId', 'name industry location assignedTo isArchived')
    .populate('createdBy', 'name email');

  if (!contact || contact.isArchived || !contact.companyId || contact.companyId.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Contact not found');
  }

  if (
    actor.role === ROLES.SALES_REPRESENTATIVE &&
    contact.companyId.assignedTo?.toString() !== actor._id.toString()
  ) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this contact');
  }

  return contact;
};

const updateContact = async (contactId, updates, actor) => {
  const contact = await Contact.findById(contactId);
  if (!contact || contact.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Contact not found');
  }

  const company = await Company.findById(contact.companyId);
  if (!company || company.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Associated company not found');
  }

  if (
    actor.role === ROLES.SALES_REPRESENTATIVE &&
    company.assignedTo?.toString() !== actor._id.toString()
  ) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Sales Representatives can only update contacts for assigned companies'
    );
  }

  if (updates.email && updates.email !== contact.email) {
    const duplicate = await Contact.findOne({
      companyId: contact.companyId,
      email: updates.email,
      _id: { $ne: contact._id },
    });
    if (duplicate) {
      throw new AppError(
        409,
        'CONFLICT',
        'A contact with this email already exists for this company'
      );
    }
    contact.email = updates.email;
  }

  if (updates.firstName !== undefined) contact.firstName = updates.firstName;
  if (updates.lastName !== undefined) contact.lastName = updates.lastName;
  if (updates.phone !== undefined) contact.phone = normalizeOptionalString(updates.phone);
  if (updates.designation !== undefined) {
    contact.designation = normalizeOptionalString(updates.designation);
  }

  await contact.save();

  return Contact.findById(contact._id)
    .populate('companyId', 'name industry location')
    .populate('createdBy', 'name email');
};

const archiveContact = async (contactId) => {
  const contact = await Contact.findById(contactId);
  if (!contact) {
    throw new AppError(404, 'NOT_FOUND', 'Contact not found');
  }
  if (contact.isArchived) {
    throw new AppError(409, 'CONFLICT', 'Contact is already archived');
  }

  const activeLeadExists = await Lead.exists({
    contactId: contact._id,
    isArchived: false,
    status: { $nin: ['Converted', 'Lost'] },
  });
  if (activeLeadExists) {
    throw new AppError(
      409,
      'CONFLICT',
      'Cannot archive contact while active leads reference them'
    );
  }

  contact.isArchived = true;
  contact.archivedAt = new Date();
  await contact.save();

  return {
    _id: contact._id,
    isArchived: contact.isArchived,
  };
};

module.exports = {
  listContacts,
  createContact,
  getContactById,
  updateContact,
  archiveContact,
};
