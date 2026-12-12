const Campaign = require('../src/models/Campaign');
const CampaignAccount = require('../src/models/CampaignAccount');
const Task = require('../src/models/Task');
const Notification = require('../src/models/Notification');

describe('Campaign and remaining collection schemas', () => {
  test('campaign requires an owner and enforces chronological dates and unique audience sizes', async () => {
    const campaign = new Campaign({
      name: 'Quarterly Outreach', startDate: new Date('2026-12-10'), endDate: new Date('2026-12-01'),
      targetCompanySizes: ['Medium', 'Medium'],
    });
    await expect(campaign.validate()).rejects.toMatchObject({ name: 'ValidationError' });
    expect(campaign.errors.createdBy).toBeDefined();
    expect(campaign.errors.endDate).toBeDefined();
    expect(campaign.errors.targetCompanySizes).toBeDefined();
  });

  test('audience membership has a unique compound index and task/notification ownership is required', async () => {
    const membershipIndex = CampaignAccount.schema.indexes().find(([keys, options]) => keys.campaignId && keys.companyId && options.unique);
    expect(membershipIndex).toBeDefined();
    await expect(new Task({ title: 'Call prospect' }).validate()).rejects.toMatchObject({
      errors: { assignedTo: expect.any(Object) },
    });
    await expect(new Notification({ type: 'LEAD_ASSIGNED', title: 'Lead assigned', message: 'Assigned' }).validate()).rejects.toMatchObject({
      errors: { recipientId: expect.any(Object) },
    });
  });
});
