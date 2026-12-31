import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { LOCAL_PUBLIC_DIR } from './config/storage.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { handlePaymentWebhook } from './controllers/checkoutController.js';
import { asyncHandler } from './utils/errors.js';
import apiRouter from './routes/index.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', env.TRUST_PROXY_VALUE);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests without Origin (e.g. webhooks, health checks, email verify clicks).
      // State-changing browser routes are further protected by csrfProtection requiring Origin + X-Requested-With.
      if (!origin) {
        callback(null, false);
        return;
      }
      if (origin === env.FRONTEND_URL) {
        callback(null, true);
        return;
      }
      callback(new Error('CORS_ORIGIN_DENIED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

// Raw body payment webhook MUST be mounted before express.json() so HMAC-SHA256 verification uses exact bytes
app.post(
  '/api/webhooks/payments',
  express.raw({ type: 'application/json', limit: '2mb' }),
  asyncHandler(handlePaymentWebhook)
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(cookieParser());

// Serve locally uploaded public images strictly in development only (private zips are never mounted statically)
if (!env.STORAGE_IS_CLOUD && !env.isProduction) {
  app.use(
    '/uploads/public',
    express.static(LOCAL_PUBLIC_DIR, {
      fallthrough: true,
      dotfiles: 'ignore',
      index: false,
      setHeaders(res) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );
}

app.use('/api', csrfProtection, apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
