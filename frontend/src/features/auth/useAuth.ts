import { useMutation, useQuery } from '@tanstack/react-query'
import { authService } from './authService'
import { useAuthStore } from '@/store/authStore'
import { queryClient } from '@/lib/queryClient'
import { LoginRequest, RegisterRequest } from '@/types/auth'
import toast from 'react-hot-toast'

export const useAuth = () => {
  const { setAuth, logout, refreshToken } = useAuthStore()

  const loginMutation = useMutation({
    mutationFn: (data: LoginRequest) => authService.login(data),
    onSuccess: async (data) => {
      // Temporarily store tokens so we can fetch /me
      useAuthStore.getState().setTokens(data.access_token, data.refresh_token)
      
      try {
        const user = await authService.getMe()
        setAuth(user, data.access_token, data.refresh_token)
        queryClient.setQueryData(['me'], user)
        toast.success('Giriş başarılı, hoş geldin!')
      } catch (error) {
        logout()
        toast.error('Kullanıcı bilgileri alınamadı.')
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Giriş yapılamadı.')
    }
  })

  const registerMutation = useMutation({
    mutationFn: (data: RegisterRequest) => authService.register(data),
    onSuccess: async (data) => {
      useAuthStore.getState().setTokens(data.access_token, data.refresh_token)
      
      try {
        const user = await authService.getMe()
        setAuth(user, data.access_token, data.refresh_token)
        queryClient.setQueryData(['me'], user)
        toast.success('Kayıt başarılı, hoş geldin!')
      } catch (error) {
        logout()
      }
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Kayıt olunamadı.')
    }
  })

  const logoutMutation = useMutation({
    mutationFn: () => {
      if (!refreshToken) return Promise.resolve()
      return authService.logout(refreshToken)
    },
    onSettled: () => {
      logout()
      toast.success('Çıkış yapıldı.')
    }
  })

  const { data: user, isLoading: isLoadingUser } = useQuery({
    queryKey: ['me'],
    queryFn: () => authService.getMe(),
    enabled: useAuthStore.getState().isAuthenticated,
    staleTime: 1000 * 60 * 5,
    retry: 1,
  })

  return {
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    
    register: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
    
    user,
    isLoadingUser
  }
}
