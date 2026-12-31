import { Router } from 'express';
import authRoutes from './authRoutes.js';
import offerStripRoutes from './offerStripRoutes.js';
import templateRoutes from './templateRoutes.js';
import bundleRoutes from './bundleRoutes.js';
import couponRoutes from './couponRoutes.js';
import checkoutRoutes from './checkoutRoutes.js';
import orderRoutes from './orderRoutes.js';
import downloadRoutes from './downloadRoutes.js';
import leadRoutes from './leadRoutes.js';
import uploadRoutes from './uploadRoutes.js';
import healthRoutes from './healthRoutes.js';

const apiRouter = Router();

apiRouter.use(healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use(offerStripRoutes);
apiRouter.use(templateRoutes);
apiRouter.use(bundleRoutes);
apiRouter.use(couponRoutes);
apiRouter.use('/checkout', checkoutRoutes);
apiRouter.use(orderRoutes);
apiRouter.use(downloadRoutes);
apiRouter.use(leadRoutes);
apiRouter.use(uploadRoutes);

export default apiRouter;
