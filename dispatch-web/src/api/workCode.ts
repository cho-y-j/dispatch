import client from './client';
import { ApiResponse, WorkCode, CreateWorkCodeRequest } from '../types';

export const getWorkCodes = async (): Promise<ApiResponse<WorkCode[]>> => {
  const response = await client.get('/work-codes');
  return response.data;
};

export const lookupWorkCode = async (code: string): Promise<ApiResponse<WorkCode>> => {
  const response = await client.get(`/work-codes/lookup/${code}`);
  return response.data;
};

export const createWorkCode = async (data: CreateWorkCodeRequest): Promise<ApiResponse<WorkCode>> => {
  const response = await client.post('/work-codes', data);
  return response.data;
};

export const deleteWorkCode = async (id: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/work-codes/${id}`);
  return response.data;
};
