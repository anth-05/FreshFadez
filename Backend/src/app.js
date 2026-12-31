import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import servicesRouter from './routes/services.js';
import availabilityRouter from './routes/availability.js';
import bookingsRouter from './routes/bookings.js';
import authRouter from './routes/auth.js';
import barberRouter from './routes/barber.js';
import paymentsRouter from './routes/payments.js';
import cancelRouter from './routes/cancel.js';
import { notFound, errorHandler } from './middleware/errors.js';

export function createApp({ rateLimits = true } = {}) {
  const app = express();
  // Behind Render's proxy the client IP arrives in X-Forwarded-For; rate limits need the real IP.
  app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 0));

  app.use(helmet());
  // Answers can hold customer details, so no browser, proxy or CDN may keep a copy.
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '10kb' }));

  const allowedOrigins = (process.env.FRONTEND_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  // Without a list any website may call the API; handy on a laptop, never on a live server.
  const isLive = Boolean(process.env.RENDER) || process.env.NODE_ENV === 'production';
  app.use(
    cors({
      origin: allowedOrigins.length ? allowedOrigins : !isLive,
    })
  );

  const bookingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
    skip: () => !rateLimits,
  });

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
    skipSuccessfulRequests: true,
    skip: () => !rateLimits,
  });

  // Covers the website checking a payment after Mollie sends the customer back; Mollie's webhook is exempt.
  const paymentLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
    skip: (req) => !rateLimits || req.path === '/webhook',
  });

  // Opening the cancel link and confirming it.
  const cancelLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
    skip: () => !rateLimits,
  });

  // Plenty for someone working in the portal, too little for pulling out data in bulk.
  const barberLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
    skip: () => !rateLimits,
  });

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/services', servicesRouter);
  app.use('/api/availability', availabilityRouter);
  app.use('/api/bookings', bookingLimiter, bookingsRouter);
  app.use('/api/payments', paymentLimiter, paymentsRouter);
  app.use('/api/cancel', cancelLimiter, cancelRouter);
  app.use('/api/auth/login', loginLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/barber', barberLimiter, barberRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
