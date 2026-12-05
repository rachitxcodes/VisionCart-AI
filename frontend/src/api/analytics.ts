import api from './client';
import {
  DailyRevenueEntry,
  RevenueTimelineEntry,
  TimelineRange,
  TopProductEntry,
  SummaryKPIs,
  LowStockAlert,
} from '../types';

export const analyticsApi = {
  getRevenueTimeline: async (range: TimelineRange = '30d'): Promise<RevenueTimelineEntry[]> => {
    const response = await api.get<RevenueTimelineEntry[]>('/api/analytics/revenue-timeline', {
      params: { range },
    });
    return response.data;
  },

  getDailyRevenue: async (days: number = 30): Promise<DailyRevenueEntry[]> => {
    const response = await api.get<DailyRevenueEntry[]>('/api/analytics/daily-revenue', {
      params: { days },
    });
    return response.data;
  },

  getTopProducts: async (limit: number = 10): Promise<TopProductEntry[]> => {
    const response = await api.get<TopProductEntry[]>('/api/analytics/top-products', {
      params: { limit },
    });
    return response.data;
  },

  getKPIs: async (days: number = 30, hours?: number): Promise<SummaryKPIs> => {
    const response = await api.get<SummaryKPIs>('/api/analytics/kpis', {
      params: hours !== undefined ? { days, hours } : { days },
    });
    return response.data;
  },

  getLowStockAlerts: async (): Promise<LowStockAlert[]> => {
    const response = await api.get<LowStockAlert[]>('/api/analytics/low-stock');
    return response.data;
  },
};

