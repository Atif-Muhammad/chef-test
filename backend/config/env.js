const dotenv = require('dotenv');
dotenv.config();

// Every variable must be set in .env (or the host's environment). No defaults: a missing value
// stops the server at startup instead of silently running with a guessable secret or wrong DB.
// SMTP_USER / SMTP_PASS must be present but may be empty: empty means mock email mode (logs instead of sending).
// PORT is not needed on Vercel, where the app runs as a serverless function and never calls listen().
const REQUIRED = [
  'MONGO_URI',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'NODE_ENV',
  'CLIENT_URL',
  'EMAIL_FROM',
  'SMTP_HOST',
  'SMTP_PORT',
  ...(process.env.VERCEL ? [] : ['PORT']),
];
const ALLOWED_EMPTY = ['SMTP_USER', 'SMTP_PASS'];

const missing = [
  ...REQUIRED.filter((key) => !process.env[key] || !process.env[key].trim()),
  ...ALLOWED_EMPTY.filter((key) => process.env[key] === undefined),
];
if (missing.length) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}. Add them to backend/.env (see .env.example).`);
}

const notNumeric = ['SMTP_PORT', ...(process.env.VERCEL ? [] : ['PORT'])].filter((key) => !Number.isInteger(Number(process.env[key])));
if (notNumeric.length) {
  throw new Error(`Environment variables must be whole numbers: ${notNumeric.join(', ')}.`);
}

module.exports = {
  PORT: Number(process.env.PORT),
  MONGO_URI: process.env.MONGO_URI,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  ACCESS_TOKEN_EXPIRES_IN: '7d',
  REFRESH_TOKEN_EXPIRES_IN: '30d',
  ACCESS_COOKIE_NAME: 'pcm_access_token',
  REFRESH_COOKIE_NAME: 'pcm_refresh_token',
  COOKIE_NAME: 'pcm_access_token', // for backwards compatibility
  NODE_ENV: process.env.NODE_ENV,
  CLIENT_URL: process.env.CLIENT_URL,
  EMAIL_FROM: process.env.EMAIL_FROM,
  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_PORT: Number(process.env.SMTP_PORT),
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASS: process.env.SMTP_PASS,
};
