const request = require('supertest');
const app = require('../src/app'); // Assumes we can import app for testing
const { getPool } = require('../src/db/pool');

// Mock external dependencies
jest.mock('../src/db/pool', () => {
  const mClient = {
    query: jest.fn(),
    release: jest.fn(),
  };
  const mPool = {
    connect: jest.fn().mockResolvedValue(mClient),
    query: jest.fn(),
  };
  return { getPool: jest.fn(() => mPool) };
});

jest.mock('../src/firestore', () => ({
  admin: {
    auth: () => ({
      verifyIdToken: jest.fn(),
    }),
    firestore: () => ({
      collection: jest.fn(() => ({
        doc: jest.fn(() => ({
          set: jest.fn(),
          delete: jest.fn(),
          collection: jest.fn(() => ({
            doc: jest.fn(() => ({
              set: jest.fn(),
              delete: jest.fn(),
            }))
          }))
        }))
      }))
    })
  }
}));

describe('Profile API', () => {
  const validToken = 'valid_token';
  const decodedToken = { uid: 'firebase_uid_123', email: 'test@example.com' };
  const mockPgUserId = 'uuid-1234';

  let pool;
  let client;

  beforeEach(() => {
    jest.clearAllMocks();
    pool = getPool();
    client = { query: jest.fn(), release: jest.fn() };
    pool.connect.mockResolvedValue(client);
    
    // Mock verifyIdToken
    require('../src/firestore').admin.auth().verifyIdToken.mockResolvedValue(decodedToken);
    
    // Mock user lookup/creation in middleware
    pool.query.mockImplementation((query) => {
      if (query.includes('SELECT id FROM users WHERE firebase_uid')) {
        return Promise.resolve({ rows: [{ id: mockPgUserId }] });
      }
      return Promise.resolve({ rows: [] });
    });
  });

  describe('GET /api/v1/profile', () => {
    it('should return aggregated profile data', async () => {
      pool.query.mockImplementation((query) => {
        if (query.includes('SELECT id FROM users')) return Promise.resolve({ rows: [{ id: mockPgUserId }] });
        if (query.includes('FROM customer_profiles')) return Promise.resolve({ rows: [{ first_name: 'John' }] });
        if (query.includes('FROM customer_addresses')) return Promise.resolve({ rows: [{ city: 'Delhi' }] });
        if (query.includes('FROM customer_preferences')) return Promise.resolve({ rows: [{ language: 'en' }] });
        return Promise.resolve({ rows: [] });
      });

      const res = await request(app)
        .get('/api/v1/profile')
        .set('Authorization', `Bearer ${validToken}`);
      
      expect(res.statusCode).toBe(200);
      expect(res.body.data.profile.first_name).toBe('John');
      expect(res.body.data.addresses[0].city).toBe('Delhi');
      expect(res.body.data.preferences.language).toBe('en');
    });

    it('should reject requests without a token', async () => {
      const res = await request(app).get('/api/v1/profile');
      expect(res.statusCode).toBe(401);
    });
  });

  describe('PATCH /api/v1/profile', () => {
    it('should update profile and queue sync', async () => {
      client.query.mockImplementation(async (queryStr) => {
        if (queryStr === 'BEGIN' || queryStr === 'COMMIT') return;
        if (queryStr.includes('UPDATE customer_profiles')) {
          return { rows: [{ id: 'profile-uuid', first_name: 'Jane' }] };
        }
        return { rows: [] }; // Audit log
      });

      // Mock Firestore sync queue insertion
      pool.query.mockImplementation(async (queryStr) => {
        if (queryStr.includes('SELECT id FROM users')) return { rows: [{ id: mockPgUserId }] };
        if (queryStr.includes('INSERT INTO firestore_sync_queue')) return { rows: [{ id: 'queue-uuid' }] };
        if (queryStr.includes('SELECT * FROM firestore_sync_queue')) return { rows: [] }; // No immediate sync lock
        return { rows: [] };
      });

      const res = await request(app)
        .patch('/api/v1/profile')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ first_name: 'Jane' });
      
      expect(res.statusCode).toBe(200);
      expect(res.body.profile.first_name).toBe('Jane');
      
      // Verify transaction was committed
      expect(client.query).toHaveBeenCalledWith('COMMIT');
      
      // Verify queue insertion
      expect(pool.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO firestore_sync_queue'),
        expect.arrayContaining(['customer_profile', 'profile-uuid', 'UPSERT'])
      );
    });
  });

  describe('POST /api/v1/profile/addresses', () => {
    it('should require recipient_name, phone, and city', async () => {
      const res = await request(app)
        .post('/api/v1/profile/addresses')
        .set('Authorization', `Bearer ${validToken}`)
        .send({ street: '123 Main' }); // Missing required fields
      
      expect(res.statusCode).toBe(400);
    });
  });
});
