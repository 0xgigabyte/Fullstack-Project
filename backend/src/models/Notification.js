const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['HIGH_INTENT_COMPANY', 'LEAD_ASSIGNED', 'TASK_DUE_SOON', 'LEAD_STATUS_CHANGED', 'CAMPAIGN_TARGET_REACHED'], required: true },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  message: { type: String, required: true, trim: true, maxlength: 500 },
  relatedEntityType: { type: String, enum: ['Company', 'Lead', 'Task', 'Campaign'], default: null },
  relatedEntityId: { type: mongoose.Schema.Types.ObjectId, default: null },
  isRead: { type: Boolean, default: false, required: true },
  readAt: { type: Date, default: null },
}, { timestamps: true, collection: 'notifications' });
notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, createdAt: -1 });
module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
