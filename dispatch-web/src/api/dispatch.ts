import client from './client';
import { ApiResponse, Dispatch, CreateDispatchRequest, Driver, DriverSearchResult } from '../types';

export const getMyDispatches = async (): Promise<ApiResponse<Dispatch[]>> => {
  const response = await client.get('/dispatches/my');
  return response.data;
};

export const getAllDispatches = async (): Promise<ApiResponse<Dispatch[]>> => {
  const response = await client.get('/dispatches');
  return response.data;
};

export const getDispatch = async (id: number): Promise<ApiResponse<Dispatch>> => {
  const response = await client.get(`/dispatches/${id}`);
  return response.data;
};

export const createDispatch = async (data: CreateDispatchRequest): Promise<ApiResponse<Dispatch>> => {
  const response = await client.post('/dispatches', data);
  return response.data;
};

export const cancelDispatch = async (id: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/dispatches/${id}`);
  return response.data;
};

// 지정 배차용 기사 목록 조회
export const getAvailableDrivers = async (): Promise<ApiResponse<Driver[]>> => {
  const response = await client.get('/drivers/available');
  return response.data;
};

// 지정 배차용 기사 검색
export const searchDrivers = async (keyword: string): Promise<ApiResponse<DriverSearchResult[]>> => {
  const response = await client.get('/drivers/search', { params: { keyword } });
  return response.data;
};
