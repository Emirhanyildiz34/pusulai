export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  full_name?: string
  grade_level?: string | null
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface MeResponse {
  id: string
  email: string
  full_name: string | null
  subscription: string
  xp: number
  level: number
  streak_days: number
  grade_level?: string | null
}
