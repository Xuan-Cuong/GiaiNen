import { Request, Response } from 'express';
import { analyticsRepository } from '../repositories/analytics.repository';

export class AnalyticsController {
  /**
   * Get license usage statistics
   */
  async getLicenseStats(req: Request, res: Response): Promise<void> {
    try {
      const stats = await analyticsRepository.getLicenseUsageStats();
      res.json(stats);
    } catch (error) {
      console.error('Error getting license stats:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve license statistics'
      });
    }
  }

  /**
   * Get recent activation activities
   */
  async getRecentActivations(req: Request, res: Response): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const activities = await analyticsRepository.getRecentActivations(limit);
      res.json(activities);
    } catch (error) {
      console.error('Error getting recent activations:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve recent activations'
      });
    }
  }

  /**
   * Get suspicious activities
   */
  async getSuspiciousActivities(req: Request, res: Response): Promise<void> {
    try {
      const activities = await analyticsRepository.detectSuspiciousActivities();
      res.json(activities);
    } catch (error) {
      console.error('Error detecting suspicious activities:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to detect suspicious activities'
      });
    }
  }

  /**
   * Get time series data
   */
  async getTimeSeriesData(req: Request, res: Response): Promise<void> {
    try {
      const days = parseInt(req.query.days as string) || 30;
      const data = await analyticsRepository.getTimeSeriesData(days);
      res.json(data);
    } catch (error) {
      console.error('Error getting time series data:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: 'Failed to retrieve time series data'
      });
    }
  }
}

export const analyticsController = new AnalyticsController();