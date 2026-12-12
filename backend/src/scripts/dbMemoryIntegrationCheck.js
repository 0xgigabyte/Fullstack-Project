process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'marketpulse_isolated_integration_secret_2026';
process.env.MONGOMS_VERSION = process.env.MONGOMS_VERSION || '4.4.31';
process.env.MONGOMS_DOWNLOAD_DIR = process.env.MONGOMS_DOWNLOAD_DIR || require('path').resolve(__dirname, '../../.mongodb-test-cache');

const assert = require('assert/strict');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const { env } = require('../config/env');
const { initializeModels, models } = require('../config/databaseModels');
const app = require('../app');
const User = require('../models/User');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Activity = require('../models/Activity');
const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Task = require('../models/Task');
const Notification = require('../models/Notification');

let assertions = 0;
const check = (condition, message) => {
  assert.ok(condition, message);
  assertions += 1;
};
const expectDuplicate = async (operation, message) => {
  try {
    await operation;
  } catch (error) {
    if (error.code === 11000) {
      check(true, message);
      return;
    }
    throw error;
  }
  throw new Error(`${message}: duplicate was accepted`);
};
const tokenFor = (user) => jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret);

async function run() {
  const replSet = await MongoMemoryReplSet.create({
    binary: { version: process.env.MONGOMS_VERSION },
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  try {
    await mongoose.connect(replSet.getUri(), { dbName: 'marketpulse_integration', autoIndex: false });

    const initial = await initializeModels();
    check(initial.length === 9, 'All nine documented collections initialize');
    for (const model of models) {
      const indexes = await model.collection.listIndexes().toArray();
      const declaredNames = model.schema.indexes().map(([, options]) => options.name).filter(Boolean);
      check(indexes.some((index) => index.name === '_id_'), `${model.collection.collectionName} has its _id index`);
      for (const name of declaredNames) check(indexes.some((index) => index.name === name), `${model.collection.collectionName} has declared index ${name}`);
    }

    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const admin = await User.create({ name: 'Integration Admin', email: `admin-${suffix}@example.test`, passwordHash: 'test-hash', role: 'Admin' });
    const managerResponse = await request(app).post('/api/users').set('Authorization', `Bearer ${tokenFor(admin)}`).send({
      name: 'Integration Sales Manager', email: `manager-${suffix}@example.com`, password: 'ManagerPass123!', role: 'Sales Manager',
    });
    check(managerResponse.status === 201, 'Admin can create a Sales Manager through the protected users API');
    const managerId = managerResponse.body.data._id;
    const repResponse = await request(app).post('/api/users').set('Authorization', `Bearer ${tokenFor(admin)}`).send({
      name: 'Managed Sales Rep', email: `rep-${suffix}@example.com`, password: 'RepPass123!', role: 'Sales Representative', managerId,
    });
    check(repResponse.status === 201 && repResponse.body.data.managerId._id === managerId, 'Admin can create a representative under a valid manager');
    const rep = await User.findById(repResponse.body.data._id);
    const managerToken = tokenFor(await User.findById(managerId));
    const secondManagerResponse = await request(app).post('/api/users').set('Authorization', `Bearer ${tokenFor(admin)}`).send({
      name: 'Other Sales Manager', email: `manager-other-${suffix}@example.com`, password: 'ManagerPass456!', role: 'Sales Manager',
    });
    check(secondManagerResponse.status === 201, 'Admin can create a second Sales Manager');
    const secondRepResponse = await request(app).post('/api/users').set('Authorization', `Bearer ${tokenFor(admin)}`).send({
      name: 'Other Managed Rep', email: `rep-other-${suffix}@example.com`, password: 'RepPass456!', role: 'Sales Representative', managerId: secondManagerResponse.body.data._id,
    });
    check(secondRepResponse.status === 201, 'Admin can assign a representative to a different Sales Manager');
    const managerRoster = await request(app).get('/api/users').set('Authorization', `Bearer ${managerToken}`);
    check(managerRoster.status === 200 && managerRoster.body.data.length === 1 && managerRoster.body.data[0]._id === rep._id.toString(), 'Sales Manager sees only their managed representatives');
    const managerPrivilegeAttempt = await request(app).post('/api/users').set('Authorization', `Bearer ${managerToken}`).send({
      name: 'Unauthorized Admin', email: `unauthorized-${suffix}@example.com`, password: 'AdminPass123!', role: 'Admin',
    });
    check(managerPrivilegeAttempt.status === 403, 'Sales Manager cannot create privileged accounts');
    const adminCreation = await request(app).post('/api/users').set('Authorization', `Bearer ${tokenFor(admin)}`).send({
      name: 'Second Admin', email: `admin-second-${suffix}@example.com`, password: 'SecondAdmin123!', role: 'Admin',
    });
    check(adminCreation.status === 201 && adminCreation.body.data.createdBy === admin._id.toString() && !adminCreation.body.data.passwordHash, 'Admin can create another Admin with creator audit and a sanitized response');
    const publicRoleEscalation = await request(app).post('/api/auth/register').send({
      name: 'Public Privilege Attempt', email: `public-admin-${suffix}@example.com`, password: 'PublicPass123!', role: 'Admin',
    });
    check(publicRoleEscalation.status === 400, 'Public registration rejects elevated role input');
    const marketingResponse = await request(app).post('/api/users').set('Authorization', `Bearer ${tokenFor(admin)}`).send({
      name: 'Campaign Owner', email: `marketing-${suffix}@example.com`, password: 'MarketingPass123!', role: 'Marketing Manager',
    });
    check(marketingResponse.status === 201, 'Admin can create a Marketing Manager through the protected users API');
    const marketing = await User.findById(marketingResponse.body.data._id);
    const otherMarketing = await User.create({ name: 'Other Campaign Owner', email: `other-${suffix}@example.test`, passwordHash: 'test-hash', role: 'Marketing Manager' });
    await expectDuplicate(User.create({ name: 'Duplicate User', email: admin.email, passwordHash: 'test-hash', role: 'Sales Representative' }), 'User email unique index prevents duplicate accounts');

    const adminToken = tokenFor(admin);
    const marketingToken = tokenFor(marketing);
    const otherMarketingToken = tokenFor(otherMarketing);
    const repToken = tokenFor(rep);

    const companyResponse = await request(app).post('/api/companies').set('Authorization', `Bearer ${adminToken}`).send({
      name: 'Integration Systems', industry: 'Test Software', location: 'Pune', companySize: 'Medium', assignedTo: rep._id.toString(),
    });
    check(companyResponse.status === 201, 'Company API persists a valid company');
    const companyId = companyResponse.body.data._id;
    const company = await Company.findById(companyId);
    check(Boolean(company) && company.createdBy.toString() === admin._id.toString(), 'Company creator relationship persists');
    check(company.assignedTo.toString() === rep._id.toString(), 'Company assignment references the active Sales Representative');

    const contactResponse = await request(app).post('/api/contacts').set('Authorization', `Bearer ${adminToken}`).send({
      companyId, firstName: 'Ari', lastName: 'Contact', email: `ari-${suffix}@example.com`,
    });
    check(contactResponse.status === 201, `Contact API persists a contact under its company (${contactResponse.status}: ${JSON.stringify(contactResponse.body?.error || {})})`);
    const contactId = contactResponse.body.data._id;
    check((await Contact.collection.listIndexes().toArray()).some((index) => index.unique && index.key.companyId === 1 && index.key.email === 1), 'Contact email compound unique index is enabled');
    check((await Contact.findById(contactId)).companyId.toString() === companyId, 'Contact company reference resolves');
    await expectDuplicate(Contact.create({ companyId, firstName: 'Duplicate', lastName: 'Contact', email: `ari-${suffix}@example.com` }), 'Contact email is unique within its company');

    const otherCompany = await Company.create({ name: 'Unrelated Systems', industry: 'Other', location: 'Delhi', companySize: 'Small' });
    const unrelatedContact = await Contact.create({ companyId: otherCompany._id, firstName: 'Other', lastName: 'Contact', email: `unrelated-${suffix}@example.test` });
    const mismatchedLead = await request(app).post('/api/leads').set('Authorization', `Bearer ${adminToken}`).send({ companyId, contactId: unrelatedContact._id.toString() });
    check(mismatchedLead.status === 400, 'Lead API rejects a contact from a different company');

    const campaignResponse = await request(app).post('/api/campaigns').set('Authorization', `Bearer ${marketingToken}`).send({
      name: 'Isolated Campaign', description: 'Database integration check', targetIndustry: 'Test Software', targetLocation: 'Pune',
      targetCompanySizes: ['Medium'], minimumIntentScore: 0,
      startDate: new Date(Date.now() - 60_000).toISOString(), endDate: new Date(Date.now() + 86_400_000).toISOString(),
      autoPopulateTargets: true,
    });
    check(campaignResponse.status === 201, `Campaign API creates with criteria targeting (${campaignResponse.body?.error?.message || campaignResponse.status})`);
    const campaignId = campaignResponse.body.data.campaign._id;
    check(campaignResponse.body.data.targetedAccountsCount === 1, 'Criteria targeting snapshots the matching company');
    const campaign = await Campaign.findById(campaignId);
    check(campaign.createdBy.toString() === marketing._id.toString(), 'Campaign owner relationship persists');

    const foreignRead = await request(app).get(`/api/campaigns/${campaignId}`).set('Authorization', `Bearer ${otherMarketingToken}`);
    check(foreignRead.status === 403, 'Marketing Managers cannot read another owner’s campaign');
    const repCampaignRead = await request(app).get(`/api/campaigns/${campaignId}`).set('Authorization', `Bearer ${repToken}`);
    check(repCampaignRead.status === 403, 'Sales Representative cannot access campaign API');

    const activateResponse = await request(app).patch(`/api/campaigns/${campaignId}/status`).set('Authorization', `Bearer ${marketingToken}`).send({ status: 'Active' });
    check(activateResponse.status === 200, `Campaign can transition from Draft to Active (${activateResponse.status}: ${JSON.stringify(activateResponse.body?.error || {})})`);
    const repeatedAudience = await request(app).post(`/api/campaigns/${campaignId}/accounts`).set('Authorization', `Bearer ${marketingToken}`).send({ mode: 'criteria' });
    check(repeatedAudience.status === 200 && repeatedAudience.body.data.addedCount === 0, 'Repeated criteria application is idempotent');
    await expectDuplicate(CampaignAccount.create({ campaignId, companyId, addedBy: marketing._id }), 'Campaign membership unique index prevents duplicates');

    const leadResponse = await request(app).post('/api/leads').set('Authorization', `Bearer ${adminToken}`).send({
      companyId, contactId, title: 'Attributed Opportunity', source: 'Campaign',
    });
    check(leadResponse.status === 201, 'Lead API persists a valid company/contact pair');
    const leadId = leadResponse.body.data._id;
    let lead = await Lead.findById(leadId).populate('companyId contactId campaignId createdBy');
    check(lead.companyId.name === 'Integration Systems' && lead.contactId.email === `ari-${suffix}@example.com`, 'Lead company and contact relationships populate');
    check(lead.campaignId?._id.toString() === campaignId, 'Active target membership attributes the lead to its campaign');

    const campaignDetails = await request(app).get(`/api/campaigns/${campaignId}`).set('Authorization', `Bearer ${marketingToken}`);
    check(campaignDetails.status === 200 && campaignDetails.body.data.performance.totalTargetedCompanies === 1, 'Campaign metrics count persisted target companies');
    check(campaignDetails.body.data.performance.totalTargetedContacts === 1 && campaignDetails.body.data.performance.enquiriesCount === 1, 'Campaign metrics count persisted contacts and attributed leads');

    const convertResponse = await request(app).patch(`/api/leads/${leadId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'Converted' });
    check(convertResponse.status === 200, 'Lead status transition to Converted persists');
    lead = await Lead.findById(leadId).populate('companyId contactId campaignId');
    check(lead.status === 'Converted' && lead.convertedAt instanceof Date, 'Converted lead retains resolved references and timestamp');
    check((await Company.findById(companyId)).status === 'Customer', 'Lead conversion promotes the associated Prospect company');
    const convertedMetrics = await request(app).get(`/api/campaigns/${campaignId}`).set('Authorization', `Bearer ${marketingToken}`);
    check(convertedMetrics.body.data.performance.convertedLeadsCount === 1 && convertedMetrics.body.data.performance.conversionRate === 100, 'Conversion metrics derive from persisted converted leads');

    const unauthorizedLeadRead = await request(app).get(`/api/leads/${leadId}`).set('Authorization', `Bearer ${repToken}`);
    check(unauthorizedLeadRead.status === 403, 'Sales Representative cannot read a lead assigned to another user');

    const task = await Task.create({ title: 'Integration follow-up', assignedTo: rep._id, createdBy: admin._id, companyId, leadId, dueDate: new Date(Date.now() + 86_400_000) });
    const notification = await Notification.create({ recipientId: rep._id, type: 'LEAD_ASSIGNED', title: 'Lead assigned', message: 'A test lead was assigned', relatedEntityType: 'Task', relatedEntityId: task._id });
    const populatedTask = await Task.findById(task._id).populate('assignedTo createdBy companyId leadId');
    const populatedNotification = await Notification.findById(notification._id).populate('recipientId');
    check(populatedTask.assignedTo.email === rep.email && populatedTask.companyId.name === 'Integration Systems' && populatedTask.leadId.title === 'Attributed Opportunity', 'Task assignment and business references persist');
    check(populatedNotification.recipientId.email === rep.email && populatedNotification.isRead === false, 'Notification recipient and unread default persist');

    const activityPayload = { eventId: `integration-${suffix}`, companyId, eventType: 'Homepage Visit', visitedPage: '/', sessionId: `session-${suffix}` };
    const activityResponse = await request(app).post('/api/activities').send(activityPayload);
    check(activityResponse.status === 201 && activityResponse.body.data.activity.pointsAwarded === 5, 'Activity API calculates and persists server-owned intent points');
    const scoreAfterFirstActivity = (await Company.findById(companyId)).intentScore;
    const duplicateActivity = await request(app).post('/api/activities').send(activityPayload);
    check(duplicateActivity.status === 200 && duplicateActivity.body.data.duplicate === true, 'Replayed activity event is idempotently ignored');
    check(scoreAfterFirstActivity === 5 && (await Company.findById(companyId)).intentScore === 5, 'Duplicate activity does not award intent points twice');
    const reversal = await request(app).post(`/api/activities/${activityResponse.body.data.activity._id}/reverse`).set('Authorization', `Bearer ${adminToken}`).send({ reason: 'Integration reversal test' });
    check(reversal.status === 201 && (await Company.findById(companyId)).intentScore === 0, 'Activity reversal preserves the ledger and recalculates company score');
    await expectDuplicate(Activity.create({ ...activityPayload, pointsAwarded: 5 }), 'Unique activity event index prevents duplicate processing');

    const beforeReinitialization = await Promise.all(models.map((model) => model.collection.listIndexes().toArray()));
    await initializeModels();
    const afterReinitialization = await Promise.all(models.map((model) => model.collection.listIndexes().toArray()));
    check(JSON.stringify(beforeReinitialization.map((items) => items.map((item) => item.name))) === JSON.stringify(afterReinitialization.map((items) => items.map((item) => item.name))), 'Repeat initialization preserves declared indexes');
    check(await User.countDocuments() === 8 && await Company.countDocuments() === 2 && await Contact.countDocuments() === 2 && await Lead.countDocuments() === 1, 'Repeat initialization preserves existing records');

    console.log(JSON.stringify({ result: 'passed', database: 'ephemeral MongoDB replica set', mongoVersion: process.env.MONGOMS_VERSION, collections: initial.length, assertions }));
  } finally {
    await mongoose.disconnect().catch(() => {});
    await replSet.stop();
  }
}

run().catch((error) => {
  console.error(`Isolated MongoDB integration check failed: ${error.stack || error.message}`);
  process.exitCode = 1;
});
