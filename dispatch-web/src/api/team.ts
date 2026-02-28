import client from './client';
import { ApiResponse, Team, TeamMember, TeamCreateRequest, TeamMemberCreateRequest, BulkMemberItem, BulkMemberCreateResponse } from '../types';

export const getTeams = async (): Promise<ApiResponse<Team[]>> => {
  const response = await client.get('/teams');
  return response.data;
};

export const getTeam = async (id: number): Promise<ApiResponse<Team>> => {
  const response = await client.get(`/teams/${id}`);
  return response.data;
};

export const createTeam = async (data: TeamCreateRequest): Promise<ApiResponse<Team>> => {
  const response = await client.post('/teams', data);
  return response.data;
};

export const updateTeam = async (id: number, data: TeamCreateRequest): Promise<ApiResponse<Team>> => {
  const response = await client.put(`/teams/${id}`, data);
  return response.data;
};

export const deleteTeam = async (id: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/teams/${id}`);
  return response.data;
};

export const createTeamMember = async (teamId: number, data: TeamMemberCreateRequest): Promise<ApiResponse<TeamMember>> => {
  const response = await client.post(`/teams/${teamId}/members`, data);
  return response.data;
};

export const removeTeamMember = async (teamId: number, userId: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/teams/${teamId}/members/${userId}`);
  return response.data;
};

export const transferMember = async (userId: number, toTeamId: number): Promise<ApiResponse<TeamMember>> => {
  const response = await client.put(`/teams/members/${userId}/transfer`, { toTeamId });
  return response.data;
};

export const withdrawMember = async (userId: number): Promise<ApiResponse<void>> => {
  const response = await client.delete(`/teams/members/${userId}/withdraw`);
  return response.data;
};

export const getMyMembers = async (): Promise<ApiResponse<TeamMember[]>> => {
  const response = await client.get('/teams/members');
  return response.data;
};

export const createMyMember = async (data: TeamMemberCreateRequest): Promise<ApiResponse<TeamMember>> => {
  const response = await client.post('/teams/members', data);
  return response.data;
};

export const getCompanyTeams = async (companyId: number): Promise<ApiResponse<Team[]>> => {
  const response = await client.get(`/teams/company/${companyId}`);
  return response.data;
};

export const getCompanyMembers = async (companyId: number): Promise<ApiResponse<TeamMember[]>> => {
  const response = await client.get(`/teams/company/${companyId}/members`);
  return response.data;
};

export const createCompanyMember = async (companyId: number, data: TeamMemberCreateRequest): Promise<ApiResponse<TeamMember>> => {
  const response = await client.post(`/teams/company/${companyId}/members`, data);
  return response.data;
};

export const changePassword = async (currentPassword: string, newPassword: string): Promise<ApiResponse<void>> => {
  const response = await client.post('/auth/change-password', { currentPassword, newPassword });
  return response.data;
};

export const updateMember = async (userId: number, data: { name?: string; memberCode?: string; orgRole?: string }): Promise<ApiResponse<TeamMember>> => {
  const response = await client.put(`/teams/members/${userId}`, data);
  return response.data;
};

export const resetMemberPassword = async (userId: number, newPassword: string): Promise<ApiResponse<void>> => {
  const response = await client.put(`/teams/members/${userId}/reset-password`, { newPassword });
  return response.data;
};

export const bulkCreateMembers = async (members: BulkMemberItem[]): Promise<ApiResponse<BulkMemberCreateResponse>> => {
  const response = await client.post('/teams/members/bulk-upload', { members });
  return response.data;
};
