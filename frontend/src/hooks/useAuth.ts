import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useEffect, useState } from "react"

import {
  type Body_login_login_access_token as AccessToken,
  ApiError,
  LoginService,
  type UserPublic,
  type UserRegister,
  UsersService,
} from "@/client"
import { handleError } from "@/utils"

const isLoggedIn = () => {
  return localStorage.getItem("access_token") !== null
}

const useAuth = () => {
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: user, error: userError } = useQuery<UserPublic | null, Error>({
    queryKey: ["currentUser"],
    queryFn: UsersService.readUserMe,
    enabled: isLoggedIn(),
    retry: false, // Don't retry on auth errors
  })
  
  // Handle auth errors separately (React Query v5 removed onError from useQuery)
  useEffect(() => {
    if (userError && userError instanceof ApiError) {
      const errDetail = (userError.body as any)?.detail || ""
      if (
        [400, 401, 403].includes(userError.status || 0) &&
        (errDetail.includes("Account is inactive") ||
         errDetail.includes("Account is suspended") ||
         errDetail.includes("Account pending approval") ||
         errDetail.includes("Account is not activated"))
      ) {
        localStorage.removeItem("access_token")
        navigate({ to: "/login" })
      }
    }
  }, [userError, navigate])

  const signUpMutation = useMutation({
    mutationFn: (data: UserRegister) =>
      UsersService.registerUser({ requestBody: data }),

    onSuccess: () => {
      navigate({ to: "/login" })
    },
    onError: (err: ApiError) => {
      handleError(err)
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] })
    },
  })

  const login = async (data: AccessToken) => {
    const response = await LoginService.loginAccessToken({
      formData: data,
    })
    localStorage.setItem("access_token", response.access_token)
  }

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: () => {
      navigate({ to: "/" })
    },
    onError: (err: ApiError) => {
      // Handle ALL scenarios explicitly:
      // - SUSPENDED: Show suspension dialog (403 or detail message)
      // - PENDING: Show pending message
      // - INACTIVE: Show inactive message
      // - Other errors: Show generic error
      const errDetail = (err.body as any)?.detail || ""
      const statusCode = err.status || 0
      
      // Check for suspended account - 403 status OR detail contains "suspended"
      if (statusCode === 403 || errDetail.toLowerCase().includes("suspended")) {
        setError("suspended")
        return // Don't show toast, just show dialog
      }
      
      if (errDetail === "Account pending approval") {
        setError("Account pending approval")
        handleError(err)
      } else if (errDetail === "Account is inactive") {
        setError("Account is inactive")
        handleError(err)
      } else {
        handleError(err)
      }
    },
  })

  const logout = () => {
    localStorage.removeItem("access_token")
    navigate({ to: "/login" })
  }

  return {
    signUpMutation,
    loginMutation,
    logout,
    user,
    error,
    resetError: () => setError(null),
  }
}

export { isLoggedIn }
export default useAuth
