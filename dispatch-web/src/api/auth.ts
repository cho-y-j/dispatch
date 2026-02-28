import client from './client';
import { ApiResponse, AuthResponse, User } from '../types';

export const login = async (email: string, password: string): Promise<ApiResponse<AuthResponse>> => {
  const response = await client.post('/auth/login', { email, password });
  return response.data;
};

export const register = async (data: {
  email: string;
  password: string;
  name: string;
  phone: string;
  role: string;
  accountType?: string;
  termsConsent?: boolean;
  privacyConsent?: boolean;
  locationConsent?: boolean;
  thirdPartyConsent?: boolean;
  marketingConsent?: boolean;
}): Promise<ApiResponse<AuthResponse>> => {
  const response = await client.post('/auth/register', data);
  return response.data;
};

export const getProfile = async (): Promise<ApiResponse<User>> => {
  const response = await client.get('/auth/me');
  return response.data;
};

export const findId = async (phone: string): Promise<ApiResponse<{ email: string }>> => {
  const response = await client.post('/auth/find-id', { phone });
  return response.data;
};

export const forgotPassword = async (email: string): Promise<ApiResponse<null>> => {
  const response = await client.post('/auth/forgot-password', { email });
  return response.data;
};

export const resetPassword = async (token: string, newPassword: string): Promise<ApiResponse<null>> => {
  const response = await client.post('/auth/reset-password', { token, newPassword });
  return response.data;
};

export const updateProfile = async (name: string, phone: string, memberCode?: string): Promise<ApiResponse<User>> => {
  const response = await client.put('/auth/profile', { name, phone, memberCode });
  return response.data;
};
