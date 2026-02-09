import client from './client';
import { ApiResponse, PriceLookupResult, PriceOptions, PriceTable, EquipmentType, DurationType } from '../types';

export interface PriceLookupParams {
  equipmentType: EquipmentType;
  meter?: number;
  tonnage?: string;
  durationType: DurationType;
  durationValue: number;
}

// 단가 조회 (쿼리 파라미터 기반)
export const lookupPrice = async (params: PriceLookupParams): Promise<ApiResponse<PriceLookupResult>> => {
  const response = await client.get('/prices', { params });
  return response.data;
};

// 옵션 조회 (드롭다운용)
export const getPriceOptions = async (): Promise<ApiResponse<PriceOptions>> => {
  const response = await client.get('/prices/options');
  return response.data;
};

// 활성 단가 목록
export const getActivePrices = async (): Promise<ApiResponse<PriceTable[]>> => {
  const response = await client.get('/prices/list');
  return response.data;
};

// 장비별 단가 목록
export const getPricesByEquipmentType = async (equipmentType: EquipmentType): Promise<ApiResponse<PriceTable[]>> => {
  const response = await client.get(`/prices/equipment/${equipmentType}`);
  return response.data;
};
