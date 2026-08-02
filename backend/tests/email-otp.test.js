const request = require('supertest');
const app = require('../src/server'); // or wherever the express app is exported
const { getPool } = require('../src/db/pool');
const { Redis } = require('@upstash/redis');
const crypto = require('crypto');

// Mock Redis
jest.mock('@upstash/redis', () => {
  return {
    Redis: jest.fn().mockImplementation(() => {
      return {
        get: jest.fn(),
        set: jest.fn(),
        incr: jest.fn().mockResolvedValue(1),
        expire: jest.fn(),
      };
    }),
  };
});

// Mock Resend Service
jest.mock('../src/services/ResendService', () => {
  return jest.fn().mockImplementation(() => {
    return {
      sendOtpCode: jest.fn().mockResolvedValue({ success: true, messageId: '123' }),
      sendWelcomeEmail: jest.fn().mockResolvedValue({ success: true, messageId: '124' }),
    };
  });
});

// Mock DB Pool
jest.mock('../src/db/pool', () => ({
  getPool: jest.fn().mockReturnValue({
    query: jest.fn().mockResolvedValue({ rowCount: 1, rows: [] }),
  }),
}));

describe('Email OTP API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/auth/email/request-otp', () => {
    it('should reject invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/email/request-otp')
        .send({ email: 'invalid-email', purpose: 'login' });
      
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should handle cooldown properly', async () => {
      // Mock redis to return truthy for cooldown
      const RedisMock = require('@upstash/redis').Redis;
      const redisInstance = new RedisMock();
      redisInstance.get.mockResolvedValueOnce('1');

      const res = await request(app)
        .post('/api/auth/email/request-otp')
        .send({ email: 'test@example.com', purpose: 'login' });
      
      expect(res.statusCode).toBe(429);
      expect(res.body.error).toContain('wait 60 seconds');
    });

    it('should generate OTP and save to DB on success', async () => {
      const res = await request(app)
        .post('/api/auth/email/request-otp')
        .send({ email: 'test@example.com', purpose: 'login' });
      
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(getPool().query).toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/email/verify-otp', () => {
    it('should reject if OTP format is invalid', async () => {
      const res = await request(app)
        .post('/api/auth/email/verify-otp')
        .send({ email: 'test@example.com', code: '123', purpose: 'login' }); 
      
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('Invalid OTP format');
    });

    it('should reject expired OTP', async () => {
      const client = {
        query: jest.fn().mockImplementation((queryStr) => {
          if (queryStr === 'BEGIN' || queryStr === 'COMMIT' || queryStr === 'ROLLBACK') return Promise.resolve();
          if (queryStr.includes('SELECT')) {
            return Promise.resolve({
              rows: [{
                id: 'uuid-123',
                otp_hash: 'hash',
                expires_at: new Date(Date.now() - 10000).toISOString(),
                attempts: 0
              }]
            });
          }
          return Promise.resolve();
        }),
        release: jest.fn()
      };
      getPool().connect.mockResolvedValueOnce(client);

      const res = await request(app)
        .post('/api/auth/email/verify-otp')
        .send({ email: 'test@example.com', code: '123456', purpose: 'login' });
      
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain('expired');
      
      expect(client.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE email_verifications SET consumed_at = NOW()'),
        ['uuid-123']
      );
    });

    it('should handle 100 concurrent requests gracefully (1 success, 99 fails)', async () => {
      let isLocked = false;
      let consumed = false;
      const client = {
        query: jest.fn().mockImplementation(async (queryStr) => {
          if (queryStr === 'BEGIN' || queryStr === 'COMMIT' || queryStr === 'ROLLBACK') return Promise.resolve();
          
          if (queryStr.includes('FOR UPDATE')) {
            // Simulate lock wait
            while (isLocked) {
              await new Promise(r => setTimeout(r, 10));
            }
            isLocked = true;
            
            if (consumed) {
              isLocked = false;
              return { rows: [] }; // Already consumed
            }
            
            return {
              rows: [{
                id: 'uuid-concurrency',
                otp_hash: '$argon2i$v=19$m=65536,t=3,p=1$c29tZXNhbHQ$somehash', // Dummy valid hash
                expires_at: new Date(Date.now() + 100000).toISOString(),
                attempts: 0
              }]
            };
          }
          
          if (queryStr.includes('UPDATE email_verifications SET verified = true')) {
            consumed = true;
          }
          
          isLocked = false;
          return { rowCount: 1 };
        }),
        release: jest.fn()
      };
      
      getPool().connect.mockResolvedValue(client);
      require('argon2').verify.mockResolvedValue(true);

      const requests = Array.from({ length: 100 }).map(() => 
        request(app)
          .post('/api/auth/email/verify-otp')
          .send({ email: 'concurrent@example.com', code: '123456', purpose: 'login' })
      );

      const responses = await Promise.all(requests);
      
      const successes = responses.filter(r => r.statusCode === 200);
      const failures = responses.filter(r => r.statusCode === 400);
      
      expect(successes.length).toBe(1);
      expect(failures.length).toBe(99);
      expect(failures[0].body.error).toContain('already consumed');
    });
  });
});
