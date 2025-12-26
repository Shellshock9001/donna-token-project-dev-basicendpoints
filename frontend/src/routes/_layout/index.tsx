import { Box, Container, Text } from "@chakra-ui/react"
import { createFileRoute } from "@tanstack/react-router"

import { type UserPublic } from "@/client"
import useAuth from "@/hooks/useAuth"

export const Route = createFileRoute("/_layout/")({
  component: Dashboard,
})

function Dashboard() {
  const { user: currentUser } = useAuth()

  return (
    <Container maxW="full" p="space.xl">
      <Box
        bg="bg.surface.low"
        borderRadius="radius.xl"
        border="1px solid"
        borderColor="border.subtle"
        p="space.2xl"
      >
        <Text 
          fontSize="font.size.2xl" 
          fontWeight="font.weight.semibold"
          color="text.primary"
          truncate 
          maxW="sm"
          mb="space.md"
        >
          Hi, {(currentUser as UserPublic)?.full_name || (currentUser as UserPublic)?.email} 👋🏼
        </Text>
        <Text fontSize="font.size.md" color="text.muted">
          Welcome back, nice to see you again!
        </Text>
      </Box>
    </Container>
  )
}
