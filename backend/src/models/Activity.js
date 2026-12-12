const mongoose = require('mongoose');
const {
  ACTIVITY_EVENT_TYPES,
  ACTIVITY_ENTRY_TYPES,
} = require('../constants/activity');

const activitySchema = new mongoose.Schema(
  {
    eventId: {
      type: String,
      required: [true, 'eventId is required for idempotency'],
      trim: true,
      minlength: [8, 'eventId must be at least 8 characters'],
      maxlength: [128, 'eventId cannot exceed 128 characters'],
    },
    entryType: {
      type: String,
      required: true,
      enum: {
        values: ACTIVITY_ENTRY_TYPES,
        message: 'entryType must be Event or Reversal',
      },
      default: 'Event',
    },
    reversesActivityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Activity',
      default: null,
    },
    reversalReason: {
      type: String,
      trim: true,
      maxlength: [300, 'Reversal reason cannot exceed 300 characters'],
      default: null,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
    visitorId: {
      type: String,
      trim: true,
      maxlength: [120, 'visitorId cannot exceed 120 characters'],
      default: null,
    },
    eventType: {
      type: String,
      required: [true, 'eventType is required'],
      enum: {
        values: ACTIVITY_EVENT_TYPES,
        message: 'Unsupported activity eventType',
      },
    },
    visitedPage: {
      type: String,
      required: [true, 'visitedPage is required'],
      trim: true,
      maxlength: [300, 'visitedPage cannot exceed 300 characters'],
    },
    sessionId: {
      type: String,
      required: [true, 'sessionId is required'],
      trim: true,
      maxlength: [120, 'sessionId cannot exceed 120 characters'],
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    pointsAwarded: {
      type: Number,
      required: true,
      min: [-30, 'pointsAwarded cannot be below -30'],
      max: [30, 'pointsAwarded cannot exceed 30'],
      default: 0,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

activitySchema.pre('validate', function validateIdentity() {
  if (!this.companyId && !this.visitorId) {
    this.invalidate('visitorId', 'Either companyId or visitorId must be provided');
  }
  if (this.entryType === 'Reversal' && !this.reversesActivityId) {
    this.invalidate('reversesActivityId', 'reversesActivityId is required for Reversal entries');
  }
});

activitySchema.index({ eventId: 1 }, { unique: true });
activitySchema.index(
  { reversesActivityId: 1 },
  { unique: true, partialFilterExpression: { reversesActivityId: { $type: 'objectId' } } }
);
activitySchema.index(
  { companyId: 1, occurredAt: -1 },
  { partialFilterExpression: { companyId: { $type: 'objectId' } } }
);
activitySchema.index(
  { companyId: 1, sessionId: 1, eventType: 1, occurredAt: -1 },
  { partialFilterExpression: { companyId: { $type: 'objectId' } } }
);
activitySchema.index({ visitorId: 1, companyId: 1, occurredAt: -1 });

const Activity = mongoose.model('Activity', activitySchema);

module.exports = Activity;
