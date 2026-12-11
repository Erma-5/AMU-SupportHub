import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'change-me-access-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'change-me-refresh-secret',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  upload: {
    maxFileSizeBytes: parseInt(process.env.MAX_FILE_SIZE_BYTES || '5242880', 10),
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    storagePath: process.env.UPLOAD_STORAGE_PATH || './uploads',
  },

  idVerification: {
    adapterType: process.env.ID_VERIFICATION_ADAPTER || 'mock',
    adapterEndpoint: process.env.ID_VERIFICATION_ENDPOINT || '',
    adapterApiKey: process.env.ID_VERIFICATION_API_KEY || '',
  },

  classifier: {
    // Set OPENAI_API_KEY to enable OpenAI classification (must start with "sk-")
    // Leave empty or unset to use the local rule-based classifier (no API key needed)
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    // Confidence below this value triggers a human review request (0.0 – 1.0)
    humanReviewThreshold: parseFloat(process.env.CLASSIFIER_REVIEW_THRESHOLD || '0.65'),
  },
}));
