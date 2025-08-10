import { Router } from 'express';
import { analyticsController } from '../controllers/analytics.controller';

const router = Router();

// Get license usage statistics
router.get('/stats', analyticsController.getLicenseStats.bind(analyticsController));

// Get recent activation activities
router.get('/activations/recent', analyticsController.getRecentActivations.bind(analyticsController));

// Get suspicious activities
router.get('/suspicious', analyticsController.getSuspiciousActivities.bind(analyticsController));

// Get time series data
router.get('/timeseries', analyticsController.getTimeSeriesData.bind(analyticsController));

export { router as analyticsRoutes };