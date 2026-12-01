import { api } from '@/lib/api'
import { LoginRequest, RegisterRequest, TokenResponse, MeResponse } from '@/types/auth' // will define

export const authService = {
  login: async (data: LoginRequest) => {
    const response = await api.post<TokenResponse>('/auth/login', data)
    return response.data
  },
  
  register: async (data: RegisterRequest) => {
    const response = await api.post<TokenResponse>('/auth/register', data)
    return response.data
  },
  
  logout: async (refreshToken: string) => {
    const response = await api.post('/auth/logout', { refresh_token: refreshToken })
    return response.data
  },
  
  getMe: async () => {
    const response = await api.get<MeResponse>('/auth/me')
    return response.data
  }
}
