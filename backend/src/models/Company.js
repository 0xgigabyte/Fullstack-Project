const mongoose = require('mongoose');
const {
  COMPANY_SIZES,
  COMPANY_STATUSES,
  INTENT_LEVELS,
} = require('../constants/company');

const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

const companySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      minlength: [2, 'Company name must be at least 2 characters'],
      maxlength: [150, 'Company name cannot exceed 150 characters'],
    },
    website: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (value) => value === null || value === '' || URL_REGEX.test(value),
        message: 'Website must be a valid http or https URL',
      },
    },
    industry: {
      type: String,
      required: [true, 'Industry is required'],
      trim: true,
      minlength: [2, 'Industry must be at least 2 characters'],
      maxlength: [100, 'Industry cannot exceed 100 characters'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      minlength: [2, 'Location must be at least 2 characters'],
      maxlength: [120, 'Location cannot exceed 120 characters'],
    },
    employeeCount: {
      type: Number,
      default: null,
      min: [1, 'Employee count must be at least 1'],
      validate: {
        validator: (value) => value === null || Number.isInteger(value),
        message: 'Employee count must be a whole number',
      },
    },
    annualRevenue: {
      type: Number,
      default: null,
      min: [0, 'Annual revenue cannot be negative'],
    },
    companySize: {
      type: String,
      required: [true, 'Company size is required'],
      enum: {
        values: COMPANY_SIZES,
        message: 'Company size must be Small, Medium, or Large',
      },
    },
    status: {
      type: String,
      required: [true, 'Account status is required'],
      enum: {
        values: COMPANY_STATUSES,
        message: 'Status must be Prospect, Customer, or Inactive',
      },
      default: 'Prospect',
    },
    intentScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      default: 0,
    },
    intentLevel: {
      type: String,
      required: true,
      enum: {
        values: INTENT_LEVELS,
        message: 'Intent level must be Low, Medium, or High',
      },
      default: 'Low',
    },
    lastActivityAt: {
      type: Date,
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

companySchema.index({ name: 'text', industry: 'text', location: 'text' });
companySchema.index({ isArchived: 1, status: 1, industry: 1, companySize: 1 });
companySchema.index({ isArchived: 1, intentScore: -1 });
companySchema.index({ isArchived: 1, annualRevenue: -1 });
companySchema.index({ isArchived: 1, assignedTo: 1, intentScore: -1 });

const Company = mongoose.model('Company', companySchema);

module.exports = Company;
