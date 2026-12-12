const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const assert = require('assert/strict');
const mongoose = require('mongoose');
const { env } = require('../config/env');
const User = require('../models/User');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Activity = require('../models/Activity');
const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const campaignService = require('../services/campaignService');

const testDatabaseName = `marketpulse_it_${Date.now()}`;
const models = [User, Company, Contact, Lead, Activity, Campaign, CampaignAccount, Task, Notification];
let assertions = 0;
const check = (condition, message) => { assert.ok(condition, message); assertions += 1; };
const expectDuplicate = async (operation, message) => {
  try {
    await operation;
  } catch (error) {
    if (error.code === 11000) { check(true, message); return; }
    throw error;
  }
  throw new Error(`${message}: duplicate was accepted`);
};

const isTransientAtlasError = (error) => /SSL routines|MongoNetworkError|Connection pool|ECONNRESET|server selection|Could not connect to any servers|MongooseServerSelectionError/i.test(String(error.message));

async function run() {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    assertions = 0;
    try {
      return await runAttempt();
    } catch (error) {
      if (!isTransientAtlasError(error) || attempt === 4) throw error;
      console.warn(`Isolated Atlas run ${attempt} hit a transient connection error; resetting only ${testDatabaseName} and retrying.`);
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === testDatabaseName) {
        await mongoose.connection.dropDatabase().catch(() => {});
      }
      await Promise.race([mongoose.disconnect().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 2000))]);
      await new Promise((resolve) => setTimeout(resolve, 15000));
    }
  }
  throw new Error('Isolated Atlas integration check exhausted retries');
}

async function runAttempt() {
  if (!env.mongodbUri) throw new Error('MONGODB_URI is required for isolated database integration checks');
  await mongoose.connect(env.mongodbUri, { dbName: testDatabaseName, serverSelectionTimeoutMS: 12000, autoIndex: false });
  check(mongoose.connection.name === testDatabaseName, 'Connected database must be the generated isolated test database');
  for (const model of models) await model.createIndexes();
  for (const model of models) {
    const indexes = await model.collection.listIndexes().toArray();
    check(indexes.some((index) => index.name === '_id_'), `${model.collection.collectionName} has its _id index`);
  }

  const user = await User.create({ name: 'Integration Admin', email: `admin-${Date.now()}@example.test`, passwordHash: 'test-hash', role: 'Admin' });
  const otherManager = await User.create({ name: 'Other Marketing User', email: `marketing-${Date.now()}@example.test`, passwordHash: 'test-hash', role: 'Marketing Manager' });
  const company = await Company.create({ name: 'Integration Systems', industry: 'Software', location: 'Pune', companySize: 'Medium', intentScore: 55, intentLevel: 'Medium', createdBy: user._id });
  const contact = await Contact.create({ companyId: company._id, firstName: 'Test', lastName: 'Contact', email: `contact-${Date.now()}@example.test`, createdBy: user._id });
  const now = Date.now();
  const created = await campaignService.createCampaign({
    name: 'Integration Campaign', description: 'Isolated persistence check', targetIndustry: 'Software',
    targetLocation: 'Pune', targetCompanySizes: ['Medium'], minimumIntentScore: 50,
    startDate: new Date(now - 60000), endDate: new Date(now + 86400000), autoPopulateTargets: true,
  }, user);
  check(created.targetedAccountsCount === 1, 'Criteria targeting includes the matching company');
  await assert.rejects(campaignService.getCampaignDetails(created.campaign._id, otherManager), (error) => error.statusCode === 403);
  check(true, 'Marketing Managers cannot read another owner’s campaign');
  const repeatedTarget = await campaignService.addAccounts(created.campaign._id, { mode: 'criteria' }, user);
  check(repeatedTarget.addedCount === 0 && repeatedTarget.totalTargetedCompanies === 1, 'Audience criteria can be applied repeatedly without duplicate membership');
  created.campaign.status = 'Active';
  await created.campaign.save();
  const attributedCampaignId = await campaignService.resolveCampaignAttribution(company._id);
  check(String(attributedCampaignId) === String(created.campaign._id), 'Active audience membership resolves campaign attribution');

  const lead = await Lead.create({ companyId: company._id, contactId: contact._id, createdBy: user._id, campaignId: attributedCampaignId, source: 'Campaign', title: 'Integration Opportunity' });
  let details = await campaignService.getCampaignDetails(created.campaign._id, user);
  check(details.performance.totalTargetedCompanies === 1, 'Campaign metrics count targeted companies');
  check(details.performance.totalTargetedContacts === 1, 'Campaign metrics count associated contacts');
  check(details.performance.enquiriesCount === 1, 'Campaign metrics count uniquely attributed leads');
  lead.status = 'Converted';
  lead.convertedAt = new Date();
  await lead.save();
  details = await campaignService.getCampaignDetails(created.campaign._id, user);
  check(details.performance.convertedLeadsCount === 1 && details.performance.conversionRate === 100, 'Conversion metrics derive from persisted lead status');
  const populatedLead = await Lead.findById(lead._id).populate('companyId contactId campaignId');
  check(populatedLead.companyId.name === company.name && populatedLead.contactId.email === contact.email && populatedLead.campaignId.name === created.campaign.name, 'Lead references resolve to the expected records');

  const activity = await Activity.create({ eventId: `integration-${Date.now()}-event`, companyId: company._id, eventType: 'Homepage Visit', visitedPage: '/', sessionId: `session-${Date.now()}`, pointsAwarded: 5 });
  check(Boolean(await Activity.findById(activity._id)), 'Activity ledger persists company-associated events');
  await expectDuplicate(Activity.create({ eventId: activity.eventId, companyId: company._id, eventType: 'Homepage Visit', visitedPage: '/', sessionId: activity.sessionId, pointsAwarded: 5 }), 'Unique activity event index enforces idempotency');
  await expectDuplicate(CampaignAccount.create({ campaignId: created.campaign._id, companyId: company._id, addedBy: user._id }), 'Unique campaign audience index prevents duplicate membership');
}

run()
  .then(async () => { console.log(JSON.stringify({ result: 'passed', assertions })); })
  .catch(async (error) => {
    console.error(`Database integration check failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === testDatabaseName) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect().catch(() => {});
    }
  });
