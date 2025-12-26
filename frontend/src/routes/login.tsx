import { Box, Container, Image, Input, Text, VStack } from "@chakra-ui/react"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
} from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { type SubmitHandler, useForm } from "react-hook-form"
import { FiLock, FiMail } from "react-icons/fi"

import type { Body_login_login_access_token as AccessToken } from "@/client"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { InputGroup } from "@/components/ui/input-group"
import { PasswordInput } from "@/components/ui/password-input"
import { SuspensionDialog } from "@/components/SuspensionDialog"
import useAuth, { isLoggedIn } from "@/hooks/useAuth"
import Logo from "/assets/images/fastapi-logo.svg"
import { emailPattern, passwordRules } from "../utils"

export const Route = createFileRoute("/login")({
  component: Login,
  beforeLoad: async () => {
    if (isLoggedIn()) {
      throw redirect({
        to: "/",
      })
    }
  },
})

function Login() {
  const { loginMutation, error, resetError } = useAuth()
  const [showSuspensionDialog, setShowSuspensionDialog] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<AccessToken>({
    mode: "onBlur",
    criteriaMode: "all",
    defaultValues: {
      username: "",
      password: "",
    },
  })

  // Show suspension dialog when error is "suspended"
  useEffect(() => {
    if (error === "suspended") {
      setShowSuspensionDialog(true)
    }
  }, [error])

  const onSubmit: SubmitHandler<AccessToken> = async (data) => {
    if (isSubmitting) return

    resetError()
    setShowSuspensionDialog(false)

    try {
      await loginMutation.mutateAsync(data)
    } catch {
      // error is handled by useAuth hook
    }
  }

  return (
    <Container
      h="100vh"
      maxW="sm"
      display="flex"
      alignItems="center"
      justifyContent="center"
      p="space.xl"
    >
      <Box
        as="form"
        onSubmit={handleSubmit(onSubmit)}
        bg="bg.surface.low"
        borderRadius="radius.xl"
        border="1px solid"
        borderColor="border.subtle"
        p="space.2xl"
        w="100%"
      >
        <VStack gap="space.lg" align="stretch">
          <Image
            src={Logo}
            alt="FastAPI logo"
            height="auto"
            maxW="2xs"
            alignSelf="center"
            mb="space.md"
          />
          <Field
            invalid={!!errors.username}
            errorText={errors.username?.message || !!error}
          >
            <InputGroup w="100%" startElement={<FiMail />}>
              <Input
                {...register("username", {
                  required: "Username is required",
                  pattern: emailPattern,
                })}
                placeholder="Email"
                type="email"
              />
            </InputGroup>
          </Field>
          <PasswordInput
            type="password"
            startElement={<FiLock />}
            {...register("password", passwordRules())}
            placeholder="Password"
            errors={errors}
          />
          <RouterLink to="/recover-password" className="main-link">
            <Text fontSize="font.size.sm" color="accent.primary" _hover={{ color: "accent.secondary" }}>
              Forgot Password?
            </Text>
          </RouterLink>
          <Button variant="solid" type="submit" loading={isSubmitting} size="md" w="100%">
            Log In
          </Button>
          <Text fontSize="font.size.sm" color="text.muted" textAlign="center">
            Don't have an account?{" "}
            <RouterLink to="/signup" className="main-link">
              <Text as="span" color="accent.primary" _hover={{ color: "accent.secondary" }}>
                Sign Up
              </Text>
            </RouterLink>
          </Text>
        </VStack>
      </Box>
      <SuspensionDialog
        isOpen={showSuspensionDialog}
        onClose={() => {
          setShowSuspensionDialog(false)
          resetError()
        }}
      />
    </Container>
  )
}
