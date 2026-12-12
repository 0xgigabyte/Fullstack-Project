const mongoose = require('mongoose');
const { LEAD_STATUSES, LEAD_SOURCES } = require('../constants/lead');

const leadNoteSchema = new mongoose.Schema(
  {
    body: {
      type: String,
      required: [true, 'Note body is required'],
      trim: true,
      minlength: [1, 'Note cannot be empty'],
      maxlength: [1000, 'Note cannot exceed 1000 characters'],
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const leadSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company ID is required'],
    },
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contact',
      required: [true, 'Contact ID is required'],
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    title: {
      type: String,
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
      default: null,
    },
    status: {
      type: String,
      required: [true, 'Lead status is required'],
      enum: {
        values: LEAD_STATUSES,
        message: 'Invalid lead status',
      },
      default: 'New',
    },
    estimatedValue: {
      type: Number,
      required: true,
      min: [0, 'Estimated value cannot be negative'],
      default: 0,
    },
    source: {
      type: String,
      required: true,
      enum: {
        values: LEAD_SOURCES,
        message: 'Invalid lead source',
      },
      default: 'Manual',
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      default: null,
    },
    notes: {
      type: [leadNoteSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 100,
        message: 'Lead cannot exceed 100 embedded notes',
      },
    },
    convertedAt: {
      type: Date,
      default: null,
    },
    lostReason: {
      type: String,
      trim: true,
      maxlength: [300, 'Lost reason cannot exceed 300 characters'],
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isArchived: {
      type: Boolean,
      required: true,
      default: false,
    },
    archivedAt: {
      type: Date,
      default: null,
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

leadSchema.index({ isArchived: 1, assignedTo: 1, status: 1, createdAt: -1 });
leadSchema.index({ isArchived: 1, status: 1, createdAt: -1 });
leadSchema.index({ isArchived: 1, companyId: 1, status: 1 });
leadSchema.index(
  { isArchived: 1, campaignId: 1, status: 1 },
  { partialFilterExpression: { campaignId: { $type: 'objectId' } } }
);
leadSchema.index({ contactId: 1 });

const Lead = mongoose.model('Lead', leadSchema);

module.exports = Lead;
