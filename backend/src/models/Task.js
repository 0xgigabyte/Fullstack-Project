const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
  description: { type: String, trim: true, maxlength: 1000, default: null },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
  leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead', default: null },
  dueDate: { type: Date, required: true },
  status: { type: String, enum: ['Pending', 'In Progress', 'Completed'], default: 'Pending', required: true },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium', required: true },
  completedAt: { type: Date, default: null },
  dueSoonNotifiedAt: { type: Date, default: null },
}, { timestamps: true, collection: 'tasks' });
taskSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });
taskSchema.index({ status: 1, dueDate: 1, dueSoonNotifiedAt: 1 });
taskSchema.index({ companyId: 1, dueDate: 1 }, { partialFilterExpression: { companyId: { $type: 'objectId' } } });
taskSchema.index({ leadId: 1, dueDate: 1 }, { partialFilterExpression: { leadId: { $type: 'objectId' } } });
module.exports = mongoose.models.Task || mongoose.model('Task', taskSchema);
