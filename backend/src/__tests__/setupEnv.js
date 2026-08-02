process.env.SUPABASE_URL = 'http://mock-supabase.local';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-key';
process.env.NODE_ENV = 'test';
process.env.SUPABASE_SERVICE_KEY = 'mock-key';
process.env.UPSTASH_REDIS_REST_URL = 'https://mock.upstash.io';
process.env.UPSTASH_REDIS_REST_TOKEN = 'mock-upstash-token';

require('dotenv').config({ path: require('path').join(__dirname, '../../../.env') });
