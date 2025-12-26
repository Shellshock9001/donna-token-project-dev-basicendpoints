import {
  Button,
  DialogRoot,
  DialogTrigger,
  Flex,
  Input,
  Text,
  VStack,
} from "@chakra-ui/react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Controller, type SubmitHandler, useForm } from "react-hook-form"
import { FaExchangeAlt } from "react-icons/fa"

import { type UserPublic, UsersService, type UserUpdate } from "@/client"
import type { ApiError } from "@/client/core/ApiError"
import useCustomToast from "@/hooks/useCustomToast"
import { emailPattern, handleError } from "@/utils"
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog"
import { Field } from "../ui/field"

interface EditUserProps {
  user: UserPublic
}

interface UserUpdateForm extends UserUpdate {
  confirm_password?: string
  role?: string
  is_active?: boolean
  is_superuser?: boolean
}

const EditUser = ({ user }: EditUserProps) => {
  const [isOpen, setIsOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<UserPublic>(user) // Track current user data
  const queryClient = useQueryClient()
  const { showSuccessToast } = useCustomToast()
  const {
    control,
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<UserUpdateForm>({
    mode: "onBlur",
    criteriaMode: "all",
    defaultValues: {
      ...currentUser,
      role: (currentUser as any).role || (currentUser.is_superuser ? "ADMIN" : "USER"), // Map legacy is_superuser to role
      status: (currentUser as any).status || (currentUser.is_active ? "ACTIVE" : "INACTIVE"), // Default status based on is_active
    },
  })
  
  // Update form when user prop changes
  useEffect(() => {
    const freshStatus = (user as any).status || (user.is_active ? "ACTIVE" : "INACTIVE")
    reset({
      ...user,
      role: (user as any).role || (user.is_superuser ? "ADMIN" : "USER"),
      status: freshStatus,
      password: "",
    })
    setCurrentUser(user)
  }, [user, reset])

  const mutation = useMutation({
    mutationFn: (data: UserUpdateForm) =>
      UsersService.updateUser({ userId: user.id, requestBody: data }),
    onSuccess: (updatedUser) => {
      showSuccessToast("User updated successfully.")
      
      // CRITICAL: Update the user in cache immediately for instant feedback
      // Update ALL queries that contain users (including paginated ones)
      queryClient.setQueriesData(
        { queryKey: ["users"], exact: false },
        (old: any) => {
          if (!old || !old.data) return old
          return {
            ...old,
            data: old.data.map((u: UserPublic) =>
              u.id === user.id ? updatedUser : u
            ),
          }
        }
      )
      
      // Only invalidate currentUser if it's the same user
      if (updatedUser.id === user.id) {
        queryClient.setQueryData(["currentUser"], updatedUser)
      }
      
      // CRITICAL: Update form with FRESH user data from API response
      // Use the updatedUser from the API response, not stale form data
      const freshStatus = (updatedUser as any).status || "ACTIVE"
      const freshIsActive = updatedUser.is_active ?? (freshStatus === "ACTIVE")
      
      // Update current user state with fresh data
      setCurrentUser(updatedUser)
      
      reset({
        ...updatedUser,
        role: (updatedUser as any).role || (updatedUser.is_superuser ? "ADMIN" : "USER"),
        status: freshStatus,
        is_active: freshIsActive, // Use fresh is_active from API
        password: "",
      })
      
      // CRITICAL: Keep dialog open so user can make multiple edits
      // Do NOT close dialog - setIsOpen(false) is commented out
      
      console.log("[EditUser Success] Form reset with fresh data:", {
        status: freshStatus,
        is_active: freshIsActive,
        updatedUser: updatedUser,
      })
    },
    onError: (err: ApiError) => {
      handleError(err)
    },
    onSettled: () => {
      // Note: We don't invalidate here because we've already updated the cache directly
      // Invalidating would trigger a refetch that might temporarily show stale data
      // The cache update above is sufficient for immediate UI updates
    },
  })

  const onSubmit: SubmitHandler<UserUpdateForm> = async (data) => {
    if (data.password === "") {
      data.password = undefined
    }
    // Set is_superuser based on role for backward compatibility
    if (data.role) {
      const adminRoles = ["SUPER_ADMIN", "ADMIN"]
      ;(data as any).is_superuser = adminRoles.includes(data.role)
    }
    
    // CRITICAL: Always get the CURRENT form values DIRECTLY from the form
    // Don't trust data object - get fresh values from form state
    // Use currentUser state (updated after each save) instead of stale user prop
    const currentStatus = getValues("status") || (currentUser as any).status || "ACTIVE"
    
    // CRITICAL: ALWAYS compute is_active ONLY from status - handle ALL scenarios
    // Status is the source of truth - compute is_active from it
    // - ACTIVE → is_active=true (can log in with full permissions)
    // - INACTIVE → is_active=true (can log in but no permissions)
    // - SUSPENDED → is_active=false (cannot log in)
    // - PENDING → is_active=false (cannot log in)
    
    // Force status and is_active to be set correctly
    data.status = currentStatus
    
    // Compute is_active from status (matches backend compute_is_active logic)
    // ACTIVE and INACTIVE can log in, PENDING and SUSPENDED cannot
    data.is_active = currentStatus === "ACTIVE" || currentStatus === "INACTIVE"
    
    console.log("[EditUser Submit] Sending update:", {
      status: data.status,
      is_active: data.is_active,
      currentStatus,
      currentUserStatus: (currentUser as any).status,
      currentUserIsActive: currentUser.is_active,
    })
    
    mutation.mutate(data)
  }

  return (
    <DialogRoot
      size={{ base: "xs", md: "md" }}
      placement="center"
      open={isOpen}
      onOpenChange={({ open }) => setIsOpen(open)}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <FaExchangeAlt fontSize="16px" />
          Edit User
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <Text mb={4}>Update the user details below.</Text>
            <VStack gap={4}>
              <Field
                required
                invalid={!!errors.email}
                errorText={errors.email?.message}
                label="Email"
              >
                <Input
                  {...register("email", {
                    required: "Email is required",
                    pattern: emailPattern,
                  })}
                  placeholder="Email"
                  type="email"
                />
              </Field>

              <Field
                invalid={!!errors.full_name}
                errorText={errors.full_name?.message}
                label="Full Name"
              >
                <Input
                  {...register("full_name")}
                  placeholder="Full name"
                  type="text"
                />
              </Field>

              <Field
                invalid={!!errors.password}
                errorText={errors.password?.message}
                label="Set Password"
              >
                <Input
                  {...register("password", {
                    minLength: {
                      value: 8,
                      message: "Password must be at least 8 characters",
                    },
                  })}
                  placeholder="Password"
                  type="password"
                />
              </Field>

              <Field
                invalid={!!errors.confirm_password}
                errorText={errors.confirm_password?.message}
                label="Confirm Password"
              >
                <Input
                  {...register("confirm_password", {
                    validate: (value) =>
                      value === getValues().password ||
                      "The passwords do not match",
                  })}
                  placeholder="Password"
                  type="password"
                />
              </Field>
            </VStack>

            <Flex mt={4} direction="column" gap={4}>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Field
                    label="Role"
                    invalid={!!errors.role}
                    errorText={errors.role?.message}
                  >
                    <select
                      {...field}
                      value={field.value || "USER"}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                        field.onChange(e.target.value)
                        // Auto-set is_superuser based on role for backward compatibility
                        const adminRoles = ["SUPER_ADMIN", "ADMIN"]
                        const isAdmin = adminRoles.includes(e.target.value)
                        control._formValues.is_superuser = isAdmin
                      }}
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        borderRadius: "6px",
                        border: "1px solid #e2e8f0",
                        fontSize: "14px",
                      }}
                    >
                      <option value="USER">User</option>
                      <option value="TEAM_MANAGER">Team Manager</option>
                      <option value="MANAGER">Manager</option>
                      <option value="ADMIN">Admin</option>
                      <option value="SUPER_ADMIN">Super Admin</option>
                    </select>
                  </Field>
                )}
              />
              <Controller
                control={control}
                name="status"
                render={({ field }) => {
                  // Only show ACTIVE/INACTIVE - PENDING is only for new signups, not manually settable
                  const currentStatus = field.value || "ACTIVE"
                  // If status is PENDING, show it but don't allow changing to PENDING
                  return (
                    <Field
                      label="Status"
                      invalid={!!errors.status}
                      errorText={errors.status?.message}
                    >
                      <select
                        {...field}
                        value={currentStatus === "PENDING" ? "ACTIVE" : currentStatus}
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                          field.onChange(e.target.value)
                        }}
                        style={{
                          width: "100%",
                          padding: "8px 12px",
                          borderRadius: "6px",
                          border: "1px solid #e2e8f0",
                          fontSize: "14px",
                        }}
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="INACTIVE">Inactive (removes permissions)</option>
                        <option value="SUSPENDED">Suspended (blocks login)</option>
                      </select>
                    </Field>
                  )
                }}
              />
            </Flex>
          </DialogBody>

          <DialogFooter gap={2}>
            <Button
              variant="subtle"
              colorPalette="gray"
              disabled={isSubmitting}
              onClick={() => setIsOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="solid" type="submit" loading={isSubmitting}>
              Save
            </Button>
          </DialogFooter>
          <DialogCloseTrigger />
        </form>
      </DialogContent>
    </DialogRoot>
  )
}

export default EditUser
