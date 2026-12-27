// Made-up settings, so the code can be loaded without a database or keys. Nothing connects to them.
process.env.DATABASE_URL = 'postgresql://test:test@localhost/test';
process.env.NEON_AUTH_BASE_URL = 'http://localhost/auth';
process.env.GEMINI_API_KEY = '';
