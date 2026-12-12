const mongoose = require('mongoose');
const { CAMPAIGN_STATUSES, COMPANY_SIZES } = require('../constants/campaign');

const campaignSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
  description: { type: String, trim: true, maxlength: 1000, default: null },
  targetIndustry: { type: String, trim: true, maxlength: 100, default: null },
  targetLocation: { type: String, trim: true, maxlength: 120, default: null },
  targetCompanySizes: [{ type: String, enum: COMPANY_SIZES }],
  minimumIntentScore: { type: Number, min: 0, max: 100, default: 0 },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { type: String, enum: CAMPAIGN_STATUSES, default: 'Draft', required: true },
  targetLeadGoal: { type: Number, min: 1, default: null },
  targetReachedNotifiedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  isArchived: { type: Boolean, default: false, required: true },
  archivedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'campaigns' });

campaignSchema.pre('validate', function validateDateRange() {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'End date must be on or after the start date');
  }
  if (new Set(this.targetCompanySizes).size !== this.targetCompanySizes.length) {
    this.invalidate('targetCompanySizes', 'Company size targets must be unique');
  }
});
campaignSchema.index({ isArchived: 1, status: 1, startDate: 1, endDate: 1 });
campaignSchema.index({ isArchived: 1, createdBy: 1, status: 1 });
campaignSchema.index({ isArchived: 1, targetIndustry: 1, targetLocation: 1 });

module.exports = mongoose.models.Campaign || mongoose.model('Campaign', campaignSchema);
