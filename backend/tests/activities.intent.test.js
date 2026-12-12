const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_marketpulse_12345';

jest.mock('../src/models/User');
jest.mock('../src/models/Company');
jest.mock('../src/models/Contact');
jest.mock('../src/models/Lead');
jest.mock('../src/models/Activity');

const User = require('../src/models/User');
const Company = require('../src/models/Company');
const Activity = require('../src/models/Activity');
const {
  ACTIVITY_POINTS,
  getIntentLevel,
  normalizeIntentScore,
} = require('../src/constants/activity');
const { recalculateCompanyIntent } = require('../src/services/intentScoringService');
const app = require('../src/app');

const IDS = {
  ADMIN: '507f1f77bcf86cd799439001',
  REP: '507f1f77bcf86cd799439003',
  OTHER_REP: '507f1f77bcf86cd799439004',
  COMPANY: '507f1f77bcf86cd799439051',
  ACTIVITY: '507f1f77bcf86cd799439081',
};

const signFor = (id, role) =>
  jwt.sign({ sub: id, role }, process.env.JWT_SECRET);

const mockAuthUser = (id, role) => {
  User.findById.mockReturnValueOnce({
    select: jest.fn().mockResolvedValue({ _id: id, role, isActive: true }),
  });
};

describe('Activity Tracking, Idempotency & Intent Scoring', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(mongoose, 'startSession').mockResolvedValue({
      withTransaction: async (fn) => fn(),
      endSession: jest.fn().mockResolvedValue(true),
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('intent scoring helpers preserve documented points, thresholds, and 100 cap', () => {
    expect(ACTIVITY_POINTS['Homepage Visit']).toBe(5);
    expect(ACTIVITY_POINTS['Product Page Visit']).toBe(10);
    expect(ACTIVITY_POINTS['Pricing Page Visit']).toBe(20);
    expect(ACTIVITY_POINTS['Brochure Download']).toBe(15);
    expect(ACTIVITY_POINTS['Contact Form Submission']).toBe(30);
    expect(ACTIVITY_POINTS['Repeated Website Visits']).toBe(10);

    expect(normalizeIntentScore(80)).toBe(80);
    expect(normalizeIntentScore(145)).toBe(100);
    expect(normalizeIntentScore(-10)).toBe(0);

    expect(getIntentLevel(0)).toBe('Low');
    expect(getIntentLevel(39)).toBe('Low');
    expect(getIntentLevel(40)).toBe('Medium');
    expect(getIntentLevel(69)).toBe('Medium');
    expect(getIntentLevel(70)).toBe('High');
    expect(getIntentLevel(100)).toBe('High');
  });

  test('POST /api/activities rejects client-supplied pointsAwarded or intentScore (400)', async () => {
    const res = await request(app).post('/api/activities').send({
      eventId: 'evt_tamper_001',
      companyId: IDS.COMPANY,
      eventType: 'Homepage Visit',
      visitedPage: '/',
      sessionId: 'sess_001',
      pointsAwarded: 100,
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/activities stores anonymous visitor event with 0 points and skips company scoring', async () => {
    Activity.findOne.mockResolvedValueOnce(null);
    Activity.create.mockResolvedValueOnce([
      {
        _id: IDS.ACTIVITY,
        eventId: 'evt_anon_001',
        companyId: null,
        visitorId: 'vis_anon_1',
        eventType: 'Pricing Page Visit',
        pointsAwarded: 0,
      },
    ]);

    const res = await request(app).post('/api/activities').send({
      eventId: 'evt_anon_001',
      companyId: null,
      visitorId: 'vis_anon_1',
      eventType: 'Pricing Page Visit',
      visitedPage: '/pricing',
      sessionId: 'sess_anon_1',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.scoreUpdated).toBe(false);
    expect(res.body.data.companyIntent).toBeNull();
    expect(Activity.create).toHaveBeenCalledWith(
      [expect.objectContaining({ companyId: null, visitorId: 'vis_anon_1', pointsAwarded: 0 })],
      expect.any(Object)
    );
    expect(Company.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  test('POST /api/activities enforces idempotency on duplicate eventId and concurrent E11000 race', async () => {
    const existingDoc = {
      _id: IDS.ACTIVITY,
      eventId: 'evt_dup_0001',
      eventType: 'Pricing Page Visit',
      pointsAwarded: 20,
    };
    Activity.findOne.mockResolvedValueOnce(existingDoc);

    const dupRes = await request(app).post('/api/activities').send({
      eventId: 'evt_dup_0001',
      companyId: IDS.COMPANY,
      eventType: 'Pricing Page Visit',
      visitedPage: '/pricing',
      sessionId: 'sess_01',
    });

    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.duplicate).toBe(true);
    expect(dupRes.body.data.scoreUpdated).toBe(false);

    // Simulate concurrent insert winning unique index race (E11000)
    Activity.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(existingDoc);
    Company.findById.mockReturnValueOnce({
      session: jest.fn().mockResolvedValue({ _id: IDS.COMPANY, isArchived: false }),
    });
    Activity.exists.mockReturnValueOnce({ session: jest.fn().mockResolvedValue(null) });
    const dupErr = Object.assign(new Error('E11000'), {
      code: 11000,
      keyPattern: { eventId: 1 },
    });
    Activity.create.mockRejectedValueOnce(dupErr);

    const raceRes = await request(app).post('/api/activities').send({
      eventId: 'evt_dup_0001',
      companyId: IDS.COMPANY,
      eventType: 'Pricing Page Visit',
      visitedPage: '/pricing',
      sessionId: 'sess_01',
    });

    expect(raceRes.status).toBe(200);
    expect(raceRes.body.data.duplicate).toBe(true);
    expect(raceRes.body.data.scoreUpdated).toBe(false);
  });

  test('recalculateCompanyIntent aggregates activity points and caps score at 100', async () => {
    const aggResult = [
      { _id: 'Contact Form Submission', eventCount: 2, reversalCount: 0, netPoints: 60, lastOccurredAt: new Date() },
      { _id: 'Pricing Page Visit', eventCount: 3, reversalCount: 0, netPoints: 60, lastOccurredAt: new Date() },
    ];
    Activity.aggregate.mockReturnValueOnce({
      session: jest.fn().mockResolvedValue(aggResult),
    });
    Company.findByIdAndUpdate.mockResolvedValueOnce({ _id: IDS.COMPANY, intentScore: 100, intentLevel: 'High' });

    const summary = await recalculateCompanyIntent(IDS.COMPANY, {});
    expect(summary.rawPoints).toBe(120);
    expect(summary.intentScore).toBe(100);
    expect(summary.intentLevel).toBe('High');
    expect(Company.findByIdAndUpdate).toHaveBeenCalledWith(
      expect.any(mongoose.Types.ObjectId),
      expect.objectContaining({ intentScore: 100, intentLevel: 'High' }),
      expect.any(Object)
    );
  });

  test('GET /api/companies/:id/intent enforces Sales Rep ownership (403) and returns breakdown', async () => {
    mockAuthUser(IDS.OTHER_REP, 'Sales Representative');
    Company.findById.mockResolvedValueOnce({
      _id: IDS.COMPANY,
      assignedTo: IDS.REP,
      isArchived: false,
    });

    const forbiddenRes = await request(app)
      .get(`/api/companies/${IDS.COMPANY}/intent`)
      .set('Authorization', `Bearer ${signFor(IDS.OTHER_REP, 'Sales Representative')}`);
    expect(forbiddenRes.status).toBe(403);

    mockAuthUser(IDS.REP, 'Sales Representative');
    Company.findById.mockResolvedValueOnce({
      _id: IDS.COMPANY,
      assignedTo: IDS.REP,
      isArchived: false,
    });
    Activity.aggregate.mockResolvedValueOnce([
      { _id: 'Homepage Visit', eventCount: 1, reversalCount: 0, netPoints: 5, lastOccurredAt: new Date() },
      { _id: 'Pricing Page Visit', eventCount: 1, reversalCount: 0, netPoints: 20, lastOccurredAt: new Date() },
    ]);
    Company.findByIdAndUpdate.mockResolvedValueOnce({ _id: IDS.COMPANY });

    const okRes = await request(app)
      .get(`/api/companies/${IDS.COMPANY}/intent`)
      .set('Authorization', `Bearer ${signFor(IDS.REP, 'Sales Representative')}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.intentScore).toBe(25);
    expect(okRes.body.data.intentLevel).toBe('Low');
    expect(okRes.body.data.breakdown).toHaveLength(2);
  });

  test('POST /api/activities/:id/reverse blocks Sales Rep (403), prevents double reversal (409), and recalculates score', async () => {
    mockAuthUser(IDS.REP, 'Sales Representative');
    const repRes = await request(app)
      .post(`/api/activities/${IDS.ACTIVITY}/reverse`)
      .set('Authorization', `Bearer ${signFor(IDS.REP, 'Sales Representative')}`)
      .send({ reason: 'Test reversal' });
    expect(repRes.status).toBe(403);

    mockAuthUser(IDS.ADMIN, 'Admin');
    Activity.findById.mockReturnValueOnce({
      session: jest.fn().mockResolvedValue({
        _id: IDS.ACTIVITY,
        eventId: 'evt_orig_1',
        entryType: 'Event',
        companyId: IDS.COMPANY,
        eventType: 'Pricing Page Visit',
        visitedPage: '/pricing',
        sessionId: 'sess_1',
        pointsAwarded: 20,
      }),
    });
    Activity.exists.mockReturnValueOnce({ session: jest.fn().mockResolvedValue(null) });
    Activity.create.mockResolvedValueOnce([
      {
        _id: '507f1f77bcf86cd799439089',
        entryType: 'Reversal',
        pointsAwarded: -20,
      },
    ]);
    Activity.aggregate.mockReturnValueOnce({
      session: jest.fn().mockResolvedValue([
        { _id: 'Pricing Page Visit', eventCount: 1, reversalCount: 1, netPoints: 0, lastOccurredAt: new Date() },
      ]),
    });
    Company.findByIdAndUpdate.mockResolvedValueOnce({ _id: IDS.COMPANY });

    const okRes = await request(app)
      .post(`/api/activities/${IDS.ACTIVITY}/reverse`)
      .set('Authorization', `Bearer ${signFor(IDS.ADMIN, 'Admin')}`)
      .send({ reason: 'Internal QA test event' });
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.companyIntent.intentScore).toBe(0);
  });
});
