const mongoose = require('mongoose');
const Activity = require('../models/Activity');
const Company = require('../models/Company');
const {
  ACTIVITY_POINTS,
  MAX_INTENT_SCORE,
  getIntentLevel,
  normalizeIntentScore,
} = require('../constants/activity');

/**
 * Determines backend-authorized points for a company-associated activity event.
 * Prevents duplicate scoring for repeated identical page/download actions within the same session
 * and validates prior-session existence for Repeated Website Visits.
 */
const computeEventPoints = async ({ companyId, sessionId, eventType, visitedPage }, session = null) => {
  if (!companyId) {
    return 0;
  }

  const basePoints = ACTIVITY_POINTS[eventType] || 0;
  if (basePoints === 0) return 0;

  if (eventType === 'Contact Form Submission') {
    return basePoints;
  }

  if (eventType === 'Repeated Website Visits') {
    const [hasPriorSession, alreadyAwardedInSession] = await Promise.all([
      Activity.exists({
        companyId,
        sessionId: { $ne: sessionId },
        entryType: 'Event',
      }).session(session),
      Activity.exists({
        companyId,
        sessionId,
        eventType: 'Repeated Website Visits',
        entryType: 'Event',
        pointsAwarded: { $gt: 0 },
      }).session(session),
    ]);

    return hasPriorSession && !alreadyAwardedInSession ? basePoints : 0;
  }

  const alreadyScoredPageInSession = await Activity.exists({
    companyId,
    sessionId,
    eventType,
    visitedPage,
    entryType: 'Event',
    pointsAwarded: { $gt: 0 },
  }).session(session);

  return alreadyScoredPageInSession ? 0 : basePoints;
};

/**
 * Aggregates all activities (events + reversals) for a company and atomically updates
 * Company.intentScore (capped 0..100), Company.intentLevel (Low/Medium/High), and lastActivityAt.
 */
const recalculateCompanyIntent = async (companyId, session = null) => {
  const objectId =
    companyId instanceof mongoose.Types.ObjectId
      ? companyId
      : new mongoose.Types.ObjectId(companyId);

  const agg = Activity.aggregate([
    { $match: { companyId: objectId } },
    {
      $group: {
        _id: '$eventType',
        eventCount: {
          $sum: { $cond: [{ $eq: ['$entryType', 'Event'] }, 1, 0] },
        },
        reversalCount: {
          $sum: { $cond: [{ $eq: ['$entryType', 'Reversal'] }, 1, 0] },
        },
        netPoints: { $sum: '$pointsAwarded' },
        lastOccurredAt: { $max: '$occurredAt' },
      },
    },
    { $sort: { netPoints: -1, _id: 1 } },
  ]);

  const breakdownRows = session ? await agg.session(session) : await agg;
  const rawPoints = breakdownRows.reduce((sum, row) => sum + (row.netPoints || 0), 0);
  const intentScore = normalizeIntentScore(rawPoints);
  const intentLevel = getIntentLevel(intentScore);
  const latestActivity = breakdownRows.reduce((latest, row) => {
    if (!row.lastOccurredAt) return latest;
    if (!latest || row.lastOccurredAt > latest) return row.lastOccurredAt;
    return latest;
  }, null);

  await Company.findByIdAndUpdate(
    objectId,
    {
      intentScore,
      intentLevel,
      ...(latestActivity ? { lastActivityAt: latestActivity } : {}),
    },
    { returnDocument: 'after', session }
  );

  return {
    companyId: objectId.toString(),
    intentScore,
    intentLevel,
    rawPoints,
    maxScore: MAX_INTENT_SCORE,
    lastActivityAt: latestActivity,
    breakdown: breakdownRows.map((row) => ({
      eventType: row._id,
      eventCount: row.eventCount,
      reversalCount: row.reversalCount,
      netPoints: row.netPoints,
    })),
  };
};

module.exports = {
  computeEventPoints,
  recalculateCompanyIntent,
};
