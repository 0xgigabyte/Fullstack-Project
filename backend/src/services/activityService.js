const mongoose = require('mongoose');
const Activity = require('../models/Activity');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const { ROLES } = require('../constants/roles');
const { computeEventPoints, recalculateCompanyIntent } = require('./intentScoringService');
const AppError = require('../utils/AppError');

const runWithTransaction = async (workFn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

const associatePendingVisitorEvents = async (visitorId, companyId, session) => {
  if (!visitorId || !companyId) return 0;

  const pending = await Activity.find({
    visitorId,
    companyId: null,
    entryType: 'Event',
  })
    .sort({ occurredAt: 1 })
    .session(session);

  let updatedCount = 0;
  for (const act of pending) {
    const pts = await computeEventPoints(
      {
        companyId,
        sessionId: act.sessionId,
        eventType: act.eventType,
        visitedPage: act.visitedPage,
      },
      session
    );
    act.companyId = companyId;
    act.pointsAwarded = pts;
    await act.save({ session });
    updatedCount += 1;
  }

  return updatedCount;
};

const maybeCreateEnquiryLead = async (company, metadata, session) => {
  const enquiry = metadata?.enquiry;
  if (!enquiry || !enquiry.email || !enquiry.firstName || !enquiry.lastName) {
    return null;
  }

  const normalizedEmail = enquiry.email.trim().toLowerCase();
  let contact = await Contact.findOne({
    companyId: company._id,
    email: normalizedEmail,
  }).session(session);

  if (!contact) {
    const createdContacts = await Contact.create(
      [
        {
          companyId: company._id,
          firstName: enquiry.firstName.trim(),
          lastName: enquiry.lastName.trim(),
          email: normalizedEmail,
          phone: enquiry.phone ? enquiry.phone.trim() : null,
          designation: enquiry.designation ? enquiry.designation.trim() : null,
          isArchived: false,
        },
      ],
      { session }
    );
    contact = createdContacts[0];
  } else if (contact.isArchived) {
    contact.isArchived = false;
    contact.archivedAt = null;
    await contact.save({ session });
  }

  const createdLeads = await Lead.create(
    [
      {
        companyId: company._id,
        contactId: contact._id,
        assignedTo: company.assignedTo || null,
        title: `${company.name} Website Enquiry`,
        status: 'New',
        estimatedValue: 0,
        source: 'Website Enquiry',
        notes: enquiry.message
          ? [
              {
                body: `Website enquiry message: ${enquiry.message.trim()}`,
                authorId: company.assignedTo || company.createdBy || company._id,
                createdAt: new Date(),
              },
            ]
          : [],
        isArchived: false,
      },
    ],
    { session }
  );

  return createdLeads[0];
};

const ingestActivity = async (payload) => {
  const existing = await Activity.findOne({ eventId: payload.eventId });
  if (existing) {
    return {
      activity: existing,
      duplicate: true,
      scoreUpdated: false,
      companyIntent: null,
    };
  }

  try {
    return await runWithTransaction(async (session) => {
      if (!payload.companyId) {
        // Anonymous visitor events stay isolated at 0 points and never alter any company score.
        const createdDocs = await Activity.create(
          [
            {
              eventId: payload.eventId,
              entryType: 'Event',
              companyId: null,
              visitorId: payload.visitorId,
              eventType: payload.eventType,
              visitedPage: payload.visitedPage,
              sessionId: payload.sessionId,
              occurredAt: payload.occurredAt || new Date(),
              pointsAwarded: 0,
              metadata: payload.metadata || {},
            },
          ],
          { session }
        );
        return {
          activity: createdDocs[0],
          duplicate: false,
          scoreUpdated: false,
          companyIntent: null,
        };
      }

      const company = await Company.findById(payload.companyId).session(session);
      if (!company || company.isArchived) {
        throw new AppError(404, 'NOT_FOUND', 'Company not found');
      }

      if (payload.visitorId) {
        await associatePendingVisitorEvents(payload.visitorId, company._id, session);
      }

      const pointsAwarded = await computeEventPoints(
        {
          companyId: company._id,
          sessionId: payload.sessionId,
          eventType: payload.eventType,
          visitedPage: payload.visitedPage,
        },
        session
      );

      const createdDocs = await Activity.create(
        [
          {
            eventId: payload.eventId,
            entryType: 'Event',
            companyId: company._id,
            visitorId: payload.visitorId || null,
            eventType: payload.eventType,
            visitedPage: payload.visitedPage,
            sessionId: payload.sessionId,
            occurredAt: payload.occurredAt || new Date(),
            pointsAwarded,
            metadata: payload.metadata || {},
          },
        ],
        { session }
      );

      let createdLeadId = null;
      if (payload.eventType === 'Contact Form Submission') {
        const lead = await maybeCreateEnquiryLead(company, payload.metadata, session);
        if (lead) createdLeadId = lead._id;
      }

      const intentSummary = await recalculateCompanyIntent(company._id, session);

      return {
        activity: createdDocs[0],
        duplicate: false,
        scoreUpdated: true,
        createdLeadId,
        companyIntent: {
          companyId: intentSummary.companyId,
          intentScore: intentSummary.intentScore,
          intentLevel: intentSummary.intentLevel,
        },
      };
    });
  } catch (err) {
    // Handle concurrent duplicate eventId race via MongoDB unique index constraint.
    if (err.code === 11000 && err.keyPattern?.eventId) {
      const winner = await Activity.findOne({ eventId: payload.eventId });
      return {
        activity: winner,
        duplicate: true,
        scoreUpdated: false,
        companyIntent: null,
      };
    }
    throw err;
  }
};

const listDemoCompanies = async () => {
  return Company.find({ isArchived: false })
    .select('_id name industry')
    .sort({ name: 1 })
    .limit(100);
};

const listActivities = async (query, actor) => {
  const {
    page = 1,
    limit = 20,
    companyId,
    visitorId,
    eventType,
    entryType,
    from,
    to,
  } = query;

  const filter = {};

  if (actor.role === ROLES.SALES_REPRESENTATIVE) {
    const assignedCompanies = await Company.find({
      assignedTo: actor._id,
      isArchived: false,
    }).distinct('_id');
    const assignedIds = assignedCompanies.map((id) => id.toString());

    if (companyId) {
      if (!assignedIds.includes(companyId)) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Sales Representatives can only view activities for assigned companies'
        );
      }
      filter.companyId = companyId;
    } else {
      filter.companyId = { $in: assignedCompanies };
    }
  } else if (companyId) {
    filter.companyId = companyId;
  }

  if (visitorId) filter.visitorId = visitorId;
  if (eventType) filter.eventType = eventType;
  if (entryType) filter.entryType = entryType;

  if (from || to) {
    filter.occurredAt = {};
    if (from) filter.occurredAt.$gte = new Date(from);
    if (to) filter.occurredAt.$lte = new Date(to);
  }

  const skip = (page - 1) * limit;
  const [activities, total] = await Promise.all([
    Activity.find(filter)
      .populate('companyId', 'name industry intentScore intentLevel')
      .sort({ occurredAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Activity.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit) || 1;
  return {
    activities,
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

const getCompanyIntent = async (companyId, actor) => {
  const company = await Company.findById(companyId);
  if (!company || company.isArchived) {
    throw new AppError(404, 'NOT_FOUND', 'Company not found');
  }

  if (
    actor.role === ROLES.SALES_REPRESENTATIVE &&
    company.assignedTo?.toString() !== actor._id.toString()
  ) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this company');
  }

  return recalculateCompanyIntent(company._id);
};

const associateVisitor = async ({ visitorId, companyId }, actor) => {
  return runWithTransaction(async (session) => {
    const company = await Company.findById(companyId).session(session);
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
        'Sales Representatives can only associate visitors with assigned companies'
      );
    }

    const associatedCount = await associatePendingVisitorEvents(visitorId, company._id, session);
    const intentSummary = await recalculateCompanyIntent(company._id, session);

    return {
      associatedCount,
      companyIntent: {
        companyId: intentSummary.companyId,
        intentScore: intentSummary.intentScore,
        intentLevel: intentSummary.intentLevel,
      },
    };
  });
};

const reverseActivity = async (activityId, { reason }) => {
  try {
    return await runWithTransaction(async (session) => {
      const original = await Activity.findById(activityId).session(session);
      if (!original) {
        throw new AppError(404, 'NOT_FOUND', 'Activity not found');
      }
      if (original.entryType === 'Reversal') {
        throw new AppError(400, 'VALIDATION_ERROR', 'Cannot reverse a reversal entry');
      }
      if (!original.companyId) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Anonymous events have zero points to reverse');
      }
      if (original.pointsAwarded <= 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Zero-point activity has no points to reverse');
      }

      const alreadyReversed = await Activity.exists({
        reversesActivityId: original._id,
      }).session(session);
      if (alreadyReversed) {
        throw new AppError(409, 'CONFLICT', 'Activity has already been reversed');
      }

      const reversalDocs = await Activity.create(
        [
          {
            eventId: `rev_${original._id.toString()}`,
            entryType: 'Reversal',
            reversesActivityId: original._id,
            reversalReason: reason,
            companyId: original.companyId,
            visitorId: original.visitorId,
            eventType: original.eventType,
            visitedPage: original.visitedPage,
            sessionId: original.sessionId,
            occurredAt: new Date(),
            pointsAwarded: -original.pointsAwarded,
            metadata: { reversedEventId: original.eventId },
          },
        ],
        { session }
      );

      const intentSummary = await recalculateCompanyIntent(original.companyId, session);
      return {
        reversalActivity: reversalDocs[0],
        companyIntent: {
          companyId: intentSummary.companyId,
          intentScore: intentSummary.intentScore,
          intentLevel: intentSummary.intentLevel,
        },
      };
    });
  } catch (err) {
    if (err.code === 11000 && err.keyPattern?.reversesActivityId) {
      throw new AppError(409, 'CONFLICT', 'Activity has already been reversed');
    }
    throw err;
  }
};

module.exports = {
  ingestActivity,
  listDemoCompanies,
  listActivities,
  getCompanyIntent,
  associateVisitor,
  reverseActivity,
};
