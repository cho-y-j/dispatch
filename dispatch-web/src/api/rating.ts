import client from './client';
import { ApiResponse, DriverRating } from '../types';

export interface RatingRequest {
  rating: number;
  comment?: string;
}

export interface DriverRatingSummary {
  driverId: number;
  overallAverageRating: number;
  totalRatingCount: number;
  companyAverageRating?: number;
  companyRatingCount?: number;
}

export const createRating = async (dispatchId: number, data: RatingRequest): Promise<ApiResponse<DriverRating>> => {
  const response = await client.post(`/dispatches/${dispatchId}/rating`, data);
  return response.data;
};

export const updateRating = async (dispatchId: number, data: RatingRequest): Promise<ApiResponse<DriverRating>> => {
  const response = await client.put(`/dispatches/${dispatchId}/rating`, data);
  return response.data;
};

export const deleteRating = async (dispatchId: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/dispatches/${dispatchId}/rating`);
  return response.data;
};

export const getRatingByDispatch = async (dispatchId: number): Promise<ApiResponse<DriverRating | null>> => {
  try {
    const response = await client.get(`/dispatches/${dispatchId}/rating`);
    return response.data;
  } catch (error: unknown) {
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      return { success: true, data: null };
    }
    throw error;
  }
};

export const getRatingsByDriver = async (driverId: number): Promise<ApiResponse<DriverRating[]>> => {
  const response = await client.get(`/drivers/${driverId}/ratings`);
  return response.data;
};

export const getMyGivenRatings = async (): Promise<ApiResponse<DriverRating[]>> => {
  const response = await client.get('/ratings/my-given');
  return response.data;
};

export const getDriverRatingSummary = async (driverId: number, companyId?: number): Promise<ApiResponse<DriverRatingSummary>> => {
  const params = companyId ? { companyId } : {};
  const response = await client.get(`/drivers/${driverId}/rating-summary`, { params });
  return response.data;
};
