import { Badge, Box, Container, Flex, Heading, Table } from "@chakra-ui/react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { z } from "zod"

import { type UserPublic, UsersService } from "@/client"
import AddUser from "@/components/Admin/AddUser"
import { UserActionsMenu } from "@/components/Common/UserActionsMenu"
import PendingUsers from "@/components/Pending/PendingUsers"
import {
  PaginationItems,
  PaginationNextTrigger,
  PaginationPrevTrigger,
  PaginationRoot,
} from "@/components/ui/pagination.tsx"

const usersSearchSchema = z.object({
  page: z.number().catch(1),
})

const PER_PAGE = 5

function getUsersQueryOptions({ page }: { page: number }) {
  return {
    queryFn: () =>
      UsersService.readUsers({ skip: (page - 1) * PER_PAGE, limit: PER_PAGE }),
    queryKey: ["users", { page }],
  }
}

export const Route = createFileRoute("/_layout/admin")({
  component: Admin,
  validateSearch: (search) => usersSearchSchema.parse(search),
})

function UsersTable() {
  const queryClient = useQueryClient()
  const currentUser = queryClient.getQueryData<UserPublic>(["currentUser"])
  const navigate = useNavigate({ from: Route.fullPath })
  const { page } = Route.useSearch()

  const { data, isLoading, isPlaceholderData } = useQuery({
    ...getUsersQueryOptions({ page }),
    placeholderData: (prevData) => prevData,
  })

  const setPage = (page: number) => {
    navigate({
      to: "/admin",
      search: (prev) => ({ ...prev, page }),
    })
  }

  const users = data?.data.slice(0, PER_PAGE) ?? []
  const count = data?.count ?? 0

  if (isLoading) {
    return <PendingUsers />
  }

  return (
    <>
      <Box
        bg="bg.surface.low"
        borderRadius="radius.lg"
        border="1px solid"
        borderColor="border.subtle"
        overflow="hidden"
      >
        <Table.Root size={{ base: "sm", md: "md" }}>
          <Table.Header>
            <Table.Row bg="bg.surface.high" borderBottom="1px solid" borderColor="border.subtle">
              <Table.ColumnHeader w="sm" color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">Full name</Table.ColumnHeader>
              <Table.ColumnHeader w="sm" color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">Email</Table.ColumnHeader>
              <Table.ColumnHeader w="sm" color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">Role</Table.ColumnHeader>
              <Table.ColumnHeader w="sm" color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">Status</Table.ColumnHeader>
              <Table.ColumnHeader w="sm" color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">Actions</Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {users?.map((user) => (
              <Table.Row 
                key={user.id} 
                opacity={isPlaceholderData ? 0.5 : 1}
                borderBottom="1px solid"
                borderColor="border.subtle"
                _hover={{
                  bg: "bg.surface.high",
                }}
                transition="background 0.2s ease"
              >
              <Table.Cell color={!user.full_name ? "gray" : "inherit"}>
                {user.full_name || "N/A"}
                {currentUser?.id === user.id && (
                  <Badge ml="1" colorScheme="teal">
                    You
                  </Badge>
                )}
              </Table.Cell>
              <Table.Cell truncate maxW="sm">
                {user.email}
              </Table.Cell>
              <Table.Cell>
                {(() => {
                  // Handle legacy roles and map them
                  let role = (user as any).role || (user.is_superuser ? "ADMIN" : "USER")
                  // Map legacy OWNER to SUPER_ADMIN for display
                  if (role === "OWNER") {
                    role = "SUPER_ADMIN"
                  }
                  // Map legacy WORKER to USER for display
                  if (role === "WORKER") {
                    role = "USER"
                  }
                  const roleColors: Record<string, string> = {
                    "SUPER_ADMIN": "red",
                    "ADMIN": "purple",
                    "MANAGER": "blue",
                    "TEAM_MANAGER": "cyan",
                    "USER": "gray",
                  }
                  const roleLabels: Record<string, string> = {
                    "SUPER_ADMIN": "Super Admin",
                    "ADMIN": "Admin",
                    "MANAGER": "Manager",
                    "TEAM_MANAGER": "Team Manager",
                    "USER": "User",
                  }
                  return (
                    <Badge colorPalette={roleColors[role] || "gray"}>
                      {roleLabels[role] || role}
                    </Badge>
                  )
                })()}
              </Table.Cell>
              <Table.Cell>
                {(() => {
                  // Display status (role status), not is_active (login access)
                  const status = (user as any).status || (user.is_active ? "ACTIVE" : "INACTIVE")
                  const statusColors: Record<string, string> = {
                    "ACTIVE": "green",
                    "INACTIVE": "orange", // Orange for inactive (permissions removed but can log in)
                    "SUSPENDED": "red", // Red for suspended (blocked from login)
                    "PENDING": "yellow",
                  }
                  const statusLabels: Record<string, string> = {
                    "ACTIVE": "Active",
                    "INACTIVE": "Inactive",
                    "SUSPENDED": "Suspended",
                    "PENDING": "Pending",
                  }
                  const colorPalette = statusColors[status] || "gray"
                  const label = statusLabels[status] || status
                  return (
                    <Badge colorPalette={colorPalette}>
                      {label}
                    </Badge>
                  )
                })()}
              </Table.Cell>
              <Table.Cell>
                <UserActionsMenu
                  user={user}
                  disabled={currentUser?.id === user.id}
                />
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
      </Box>
      <Flex justifyContent="flex-end" mt={4}>
        <PaginationRoot
          count={count}
          pageSize={PER_PAGE}
          onPageChange={({ page }) => setPage(page)}
        >
          <Flex>
            <PaginationPrevTrigger />
            <PaginationItems />
            <PaginationNextTrigger />
          </Flex>
        </PaginationRoot>
      </Flex>
    </>
  )
}

function Admin() {
  return (
    <Container maxW="full" p="space.xl">
      <Heading 
        size="lg" 
        pt="space.2xl"
        pb="space.lg"
        color="text.primary"
        fontWeight="font.weight.semibold"
        fontSize="font.size.2xl"
        mb="space.lg"
      >
        Users Management
      </Heading>

      <AddUser />
      <UsersTable />
    </Container>
  )
}
