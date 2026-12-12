const mongoose = require('mongoose');

const campaignAccountSchema = new mongoose.Schema({
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', required: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
  selectionType: { type: String, enum: ['CriteriaMatch', 'ManualSelection'], default: 'CriteriaMatch', required: true },
  intentScoreAtTargeting: { type: Number, min: 0, max: 100, default: null },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true, collection: 'campaignaccounts' });

campaignAccountSchema.index({ campaignId: 1, companyId: 1 }, { unique: true });
campaignAccountSchema.index({ companyId: 1, campaignId: 1 });
module.exports = mongoose.models.CampaignAccount || mongoose.model('CampaignAccount', campaignAccountSchema);
