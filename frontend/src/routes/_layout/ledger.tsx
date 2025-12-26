import { Badge, Box, Container, Flex, Heading, Input, Table, Text } from "@chakra-ui/react"
import { useQuery } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import {
  PaginationItems,
  PaginationNextTrigger,
  PaginationPrevTrigger,
  PaginationRoot,
} from "@/components/ui/pagination.tsx"

const ledgerSearchSchema = z.object({
  page: z.number().catch(1),
  user_id: z.string().uuid().optional(),
  actor_id: z.string().uuid().optional(),
  task_id: z.number().optional(),
  action_type: z.enum(["AWARD_ON_COMPLETION", "BONUS", "ADJUSTMENT", "REVERSAL"]).optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  sort_by: z.enum(["created_at", "amount"]).catch("created_at"),
  sort_desc: z.boolean().catch(true),
})

const PER_PAGE = 20

function getLedgerQueryOptions(params: {
  page: number
  user_id?: string
  actor_id?: string
  task_id?: number
  action_type?: string
  start_date?: string
  end_date?: string
  sort_by: string
  sort_desc: boolean
}) {
  return {
    queryFn: async () => {
      const queryParams = new URLSearchParams()
      queryParams.set("skip", String((params.page - 1) * PER_PAGE))
      queryParams.set("limit", String(PER_PAGE))
      if (params.user_id) queryParams.set("user_id", params.user_id)
      if (params.actor_id) queryParams.set("actor_id", params.actor_id)
      if (params.task_id) queryParams.set("task_id", String(params.task_id))
      if (params.action_type) queryParams.set("action_type", params.action_type)
      if (params.start_date) queryParams.set("start_date", params.start_date)
      if (params.end_date) queryParams.set("end_date", params.end_date)
      queryParams.set("sort_by", params.sort_by)
      queryParams.set("sort_desc", String(params.sort_desc))

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/v1/admin/ledger/?${queryParams.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
        }
      )
      if (!response.ok) throw new Error("Failed to fetch ledger")
      return response.json()
    },
    queryKey: ["ledger", params],
  }
}

function getTopUsersQueryOptions(startDate?: string, endDate?: string) {
  return {
    queryFn: async () => {
      const queryParams = new URLSearchParams()
      queryParams.set("limit", "10")
      if (startDate) queryParams.set("start_date", startDate)
      if (endDate) queryParams.set("end_date", endDate)

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/v1/admin/ledger/top-users?${queryParams.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
        }
      )
      if (!response.ok) throw new Error("Failed to fetch top users")
      return response.json()
    },
    queryKey: ["top-users", startDate, endDate],
  }
}

function getTopTasksQueryOptions(startDate?: string, endDate?: string) {
  return {
    queryFn: async () => {
      const queryParams = new URLSearchParams()
      queryParams.set("limit", "10")
      if (startDate) queryParams.set("start_date", startDate)
      if (endDate) queryParams.set("end_date", endDate)

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/v1/admin/ledger/top-tasks?${queryParams.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
        }
      )
      if (!response.ok) throw new Error("Failed to fetch top tasks")
      return response.json()
    },
    queryKey: ["top-tasks", startDate, endDate],
  }
}

function getTopActorsQueryOptions(startDate?: string, endDate?: string) {
  return {
    queryFn: async () => {
      const queryParams = new URLSearchParams()
      queryParams.set("limit", "10")
      if (startDate) queryParams.set("start_date", startDate)
      if (endDate) queryParams.set("end_date", endDate)

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/v1/admin/ledger/top-actors?${queryParams.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
        }
      )
      if (!response.ok) throw new Error("Failed to fetch top actors")
      return response.json()
    },
    queryKey: ["top-actors", startDate, endDate],
  }
}

function getHighAdjustmentsQueryOptions(startDate?: string, endDate?: string) {
  return {
    queryFn: async () => {
      const queryParams = new URLSearchParams()
      queryParams.set("limit", "10")
      if (startDate) queryParams.set("start_date", startDate)
      if (endDate) queryParams.set("end_date", endDate)

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/v1/admin/ledger/high-adjustments?${queryParams.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
        }
      )
      if (!response.ok) throw new Error("Failed to fetch high adjustments")
      return response.json()
    },
    queryKey: ["high-adjustments", startDate, endDate],
  }
}

export const Route = createFileRoute("/_layout/ledger" as any)({
  component: Ledger,
  validateSearch: (search) => ledgerSearchSchema.parse(search),
})

function Ledger() {
  const navigate = useNavigate({ from: Route.fullPath })
  const { page, user_id, actor_id, task_id, action_type, start_date, end_date, sort_by, sort_desc } = Route.useSearch()
  
  const [selectedActionType, setSelectedActionType] = useState<string | undefined>(action_type)
  const [userIdFilter, setUserIdFilter] = useState<string>(user_id || "")
  const [actorIdFilter, setActorIdFilter] = useState<string>(actor_id || "")
  const [taskIdFilter, setTaskIdFilter] = useState<string>(task_id ? String(task_id) : "")
  const [startDateFilter, setStartDateFilter] = useState<string>(start_date || "")
  const [endDateFilter, setEndDateFilter] = useState<string>(end_date || "")
  const [activeTab, setActiveTab] = useState<"ledger" | "overview">("ledger")

  const { data, isLoading } = useQuery(
    getLedgerQueryOptions({
      page,
      user_id: userIdFilter || undefined,
      actor_id: actorIdFilter || undefined,
      task_id: taskIdFilter ? parseInt(taskIdFilter) : undefined,
      action_type: selectedActionType,
      start_date: startDateFilter || undefined,
      end_date: endDateFilter || undefined,
      sort_by,
      sort_desc,
    })
  )

  const { data: topUsersData } = useQuery(getTopUsersQueryOptions(startDateFilter || undefined, endDateFilter || undefined))
  const { data: topTasksData } = useQuery(getTopTasksQueryOptions(startDateFilter || undefined, endDateFilter || undefined))
  const { data: topActorsData } = useQuery(getTopActorsQueryOptions(startDateFilter || undefined, endDateFilter || undefined))
  const { data: highAdjustmentsData } = useQuery(getHighAdjustmentsQueryOptions(startDateFilter || undefined, endDateFilter || undefined))

  const entries = data?.data ?? []
  const count = data?.count ?? 0
  const topUsers = topUsersData?.data ?? []
  const topTasks = topTasksData?.data ?? []
  const topActors = topActorsData?.data ?? []
  const highAdjustments = highAdjustmentsData?.data ?? []

  const actionTypeColors: Record<string, string> = {
    AWARD_ON_COMPLETION: "green",
    BONUS: "blue",
    ADJUSTMENT: "orange",
    REVERSAL: "red",
  }

  const actionTypeLabels: Record<string, string> = {
    AWARD_ON_COMPLETION: "Award",
    BONUS: "Bonus",
    ADJUSTMENT: "Adjustment",
    REVERSAL: "Reversal",
  }

  const applyFilters = () => {
    navigate({
      to: "/ledger" as any,
      search: {
        page: 1,
        user_id: userIdFilter || undefined,
        actor_id: actorIdFilter || undefined,
        task_id: taskIdFilter ? parseInt(taskIdFilter) : undefined,
        action_type: selectedActionType,
        start_date: startDateFilter || undefined,
        end_date: endDateFilter || undefined,
        sort_by,
        sort_desc,
      } as any,
    })
  }

  const clearFilters = () => {
    setSelectedActionType(undefined)
    setUserIdFilter("")
    setActorIdFilter("")
    setTaskIdFilter("")
    setStartDateFilter("")
    setEndDateFilter("")
    navigate({
      to: "/ledger" as any,
      search: { page: 1, sort_by: "created_at", sort_desc: true } as any,
    })
  }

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
        Rewards Ledger
      </Heading>

      {/* Tabs */}
      <Flex gap="space.sm" mb="space.lg" borderBottom="1px solid" borderColor="border.subtle">
        <Button
          variant={activeTab === "ledger" ? "solid" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("ledger")}
        >
          Ledger Table
        </Button>
        <Button
          variant={activeTab === "overview" ? "solid" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("overview")}
        >
          Rewards Overview
        </Button>
      </Flex>

      {activeTab === "ledger" ? (
        <>
          {/* Filters */}
          <Box
            bg="bg.surface.low"
            borderRadius="radius.lg"
            border="1px solid"
            borderColor="border.subtle"
            p="space.lg"
            mb="space.lg"
          >
            <Flex direction="column" gap="space.md">
              <Flex gap="space.sm" flexWrap="wrap" align="center">
                <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium" minW="100px">
                  Action Type:
                </Text>
                <Button
                  variant={!selectedActionType ? "solid" : "ghost"}
                  size="sm"
                  onClick={() => setSelectedActionType(undefined)}
                >
                  All
                </Button>
                {Object.entries(actionTypeLabels).map(([value, label]) => (
                  <Button
                    key={value}
                    variant={selectedActionType === value ? "solid" : "ghost"}
                    size="sm"
                    onClick={() => setSelectedActionType(value)}
                  >
                    {label}
                  </Button>
                ))}
              </Flex>

              <Flex gap="space.md" flexWrap="wrap" align="center">
                <Box flex="1" minW="200px">
                  <Text fontSize="font.size.xs" color="text.muted" mb="space.xs">
                    User ID (worker)
                  </Text>
                  <Input
                    placeholder="Filter by user ID"
                    value={userIdFilter}
                    onChange={(e) => setUserIdFilter(e.target.value)}
                    size="sm"
                  />
                </Box>
                <Box flex="1" minW="200px">
                  <Text fontSize="font.size.xs" color="text.muted" mb="space.xs">
                    Actor ID (approver/admin)
                  </Text>
                  <Input
                    placeholder="Filter by actor ID"
                    value={actorIdFilter}
                    onChange={(e) => setActorIdFilter(e.target.value)}
                    size="sm"
                  />
                </Box>
                <Box flex="1" minW="200px">
                  <Text fontSize="font.size.xs" color="text.muted" mb="space.xs">
                    Task ID
                  </Text>
                  <Input
                    placeholder="Filter by task ID"
                    value={taskIdFilter}
                    onChange={(e) => setTaskIdFilter(e.target.value)}
                    size="sm"
                    type="number"
                  />
                </Box>
              </Flex>

              <Flex gap="space.md" flexWrap="wrap" align="center">
                <Box flex="1" minW="200px">
                  <Text fontSize="font.size.xs" color="text.muted" mb="space.xs">
                    Start Date
                  </Text>
                  <Input
                    type="datetime-local"
                    value={startDateFilter}
                    onChange={(e) => setStartDateFilter(e.target.value)}
                    size="sm"
                  />
                </Box>
                <Box flex="1" minW="200px">
                  <Text fontSize="font.size.xs" color="text.muted" mb="space.xs">
                    End Date
                  </Text>
                  <Input
                    type="datetime-local"
                    value={endDateFilter}
                    onChange={(e) => setEndDateFilter(e.target.value)}
                    size="sm"
                  />
                </Box>
              </Flex>

              <Flex gap="space.sm" justify="flex-end">
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Clear Filters
                </Button>
                <Button variant="solid" size="sm" onClick={applyFilters}>
                  Apply Filters
                </Button>
              </Flex>
            </Flex>
          </Box>

          {/* Sort Controls */}
          <Flex gap="space.sm" mb="space.md" align="center">
            <Text fontSize="font.size.sm" color="text.muted">
              Sort by:
            </Text>
            <Button
              variant={sort_by === "created_at" ? "solid" : "ghost"}
              size="sm"
              onClick={() => {
                navigate({
                  to: "/ledger" as any,
                  search: { page, user_id, actor_id, task_id, action_type, start_date, end_date, sort_by: "created_at", sort_desc } as any,
                })
              }}
            >
              Timestamp
            </Button>
            <Button
              variant={sort_by === "amount" ? "solid" : "ghost"}
              size="sm"
              onClick={() => {
                navigate({
                  to: "/ledger" as any,
                  search: { page, user_id, actor_id, task_id, action_type, start_date, end_date, sort_by: "amount", sort_desc } as any,
                })
              }}
            >
              Amount
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                navigate({
                  to: "/ledger" as any,
                  search: { page, user_id, actor_id, task_id, action_type, start_date, end_date, sort_by, sort_desc: !sort_desc } as any,
                })
              }}
            >
              {sort_desc ? "↓ Desc" : "↑ Asc"}
            </Button>
          </Flex>

          {/* Ledger Table */}
          {isLoading ? (
            <Text color="text.muted">Loading ledger entries...</Text>
          ) : (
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
                      <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                        Timestamp
                      </Table.ColumnHeader>
                      <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                        User
                      </Table.ColumnHeader>
                      <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                        Actor
                      </Table.ColumnHeader>
                      <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                        Task
                      </Table.ColumnHeader>
                      <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                        Action
                      </Table.ColumnHeader>
                      <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                        Amount
                      </Table.ColumnHeader>
                      <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                        Balance
                      </Table.ColumnHeader>
                    </Table.Row>
                  </Table.Header>
                  <Table.Body>
                    {entries.length === 0 ? (
                      <Table.Row>
                        <Table.Cell colSpan={7} textAlign="center" color="text.muted" py="space.xl">
                          No ledger entries found
                        </Table.Cell>
                      </Table.Row>
                    ) : (
                      entries.map((entry: any) => (
                        <Table.Row
                          key={entry.id}
                          borderBottom="1px solid"
                          borderColor="border.subtle"
                          _hover={{
                            bg: "bg.surface.high",
                          }}
                          transition="background 0.2s ease"
                        >
                          <Table.Cell color="text.muted" fontSize="font.size.sm">
                            {new Date(entry.created_at).toLocaleString()}
                          </Table.Cell>
                          <Table.Cell>{entry.user_name || "N/A"}</Table.Cell>
                          <Table.Cell>{entry.actor_name || "N/A"}</Table.Cell>
                          <Table.Cell>{entry.task_title || "—"}</Table.Cell>
                          <Table.Cell>
                            <Badge colorPalette={actionTypeColors[entry.action_type] || "gray"}>
                              {actionTypeLabels[entry.action_type] || entry.action_type}
                            </Badge>
                          </Table.Cell>
                          <Table.Cell
                            color={entry.amount >= 0 ? "accent.success" : "accent.danger"}
                            fontWeight="font.weight.semibold"
                          >
                            {entry.amount >= 0 ? "+" : ""}
                            {entry.amount} {entry.unit}
                          </Table.Cell>
                          <Table.Cell color="text.muted" fontSize="font.size.sm">
                            {entry.previous_balance} → {entry.new_balance}
                          </Table.Cell>
                        </Table.Row>
                      ))
                    )}
                  </Table.Body>
                </Table.Root>
              </Box>

              {/* Pagination */}
              {count > PER_PAGE && (
                <Flex justifyContent="flex-end" mt={4}>
                  <PaginationRoot
                    count={count}
                    pageSize={PER_PAGE}
                    onPageChange={({ page: newPage }) => {
                      navigate({
                        to: "/ledger" as any,
                        search: { page: newPage, user_id, actor_id, task_id, action_type, start_date, end_date, sort_by, sort_desc } as any,
                      })
                    }}
                  >
                    <Flex>
                      <PaginationPrevTrigger />
                      <PaginationItems />
                      <PaginationNextTrigger />
                    </Flex>
                  </PaginationRoot>
                </Flex>
              )}
            </>
          )}
        </>
      ) : (
        /* Rewards Overview Tab */
        <Flex direction="column" gap="space.xl">
          {/* Top Earners */}
          <Box
            bg="bg.surface.low"
            borderRadius="radius.lg"
            border="1px solid"
            borderColor="border.subtle"
            p="space.lg"
          >
            <Heading fontSize="font.size.lg" fontWeight="font.weight.semibold" color="text.primary" mb="space.md">
              Top Earning Users
            </Heading>
            <Table.Root size="sm">
              <Table.Header>
                <Table.Row bg="bg.surface.high" borderBottom="1px solid" borderColor="border.subtle">
                  <Table.ColumnHeader>User</Table.ColumnHeader>
                  <Table.ColumnHeader>Total Tokens</Table.ColumnHeader>
                  <Table.ColumnHeader>Tasks</Table.ColumnHeader>
                  <Table.ColumnHeader>First Reward</Table.ColumnHeader>
                  <Table.ColumnHeader>Last Reward</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {topUsers.map((user: any) => (
                  <Table.Row key={user.user_id} borderBottom="1px solid" borderColor="border.subtle">
                    <Table.Cell>{user.user_name || "N/A"}</Table.Cell>
                    <Table.Cell fontWeight="font.weight.semibold" color="accent.success">
                      {user.total_tokens_earned}
                    </Table.Cell>
                    <Table.Cell>{user.number_of_rewarded_tasks}</Table.Cell>
                    <Table.Cell color="text.muted" fontSize="font.size.sm">
                      {user.first_reward_at ? new Date(user.first_reward_at).toLocaleDateString() : "—"}
                    </Table.Cell>
                    <Table.Cell color="text.muted" fontSize="font.size.sm">
                      {user.last_reward_at ? new Date(user.last_reward_at).toLocaleDateString() : "—"}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>

          {/* Most Rewarding Tasks */}
          <Box
            bg="bg.surface.low"
            borderRadius="radius.lg"
            border="1px solid"
            borderColor="border.subtle"
            p="space.lg"
          >
            <Heading fontSize="font.size.lg" fontWeight="font.weight.semibold" color="text.primary" mb="space.md">
              Most Rewarding Tasks
            </Heading>
            <Table.Root size="sm">
              <Table.Header>
                <Table.Row bg="bg.surface.high" borderBottom="1px solid" borderColor="border.subtle">
                  <Table.ColumnHeader>Task</Table.ColumnHeader>
                  <Table.ColumnHeader>Total Distributed</Table.ColumnHeader>
                  <Table.ColumnHeader>Participants</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {topTasks.map((task: any) => (
                  <Table.Row key={task.task_id} borderBottom="1px solid" borderColor="border.subtle">
                    <Table.Cell>{task.task_title || "N/A"}</Table.Cell>
                    <Table.Cell fontWeight="font.weight.semibold" color="accent.success">
                      {task.total_tokens_distributed}
                    </Table.Cell>
                    <Table.Cell>{task.number_of_rewarded_participants}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>

          {/* Most Active Admins */}
          <Box
            bg="bg.surface.low"
            borderRadius="radius.lg"
            border="1px solid"
            borderColor="border.subtle"
            p="space.lg"
          >
            <Heading fontSize="font.size.lg" fontWeight="font.weight.semibold" color="text.primary" mb="space.md">
              Most Active Admins/Managers
            </Heading>
            <Table.Root size="sm">
              <Table.Header>
                <Table.Row bg="bg.surface.high" borderBottom="1px solid" borderColor="border.subtle">
                  <Table.ColumnHeader>Actor</Table.ColumnHeader>
                  <Table.ColumnHeader>Events</Table.ColumnHeader>
                  <Table.ColumnHeader>Positive Amount</Table.ColumnHeader>
                  <Table.ColumnHeader>Negative Amount</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {topActors.map((actor: any) => (
                  <Table.Row key={actor.actor_id} borderBottom="1px solid" borderColor="border.subtle">
                    <Table.Cell>{actor.actor_name || "N/A"}</Table.Cell>
                    <Table.Cell>{actor.event_count}</Table.Cell>
                    <Table.Cell color="accent.success">{actor.total_positive_amount}</Table.Cell>
                    <Table.Cell color="accent.danger">{actor.total_negative_amount}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>

          {/* High Adjustment Users */}
          <Box
            bg="bg.surface.low"
            borderRadius="radius.lg"
            border="1px solid"
            borderColor="border.subtle"
            p="space.lg"
          >
            <Heading fontSize="font.size.lg" fontWeight="font.weight.semibold" color="text.primary" mb="space.md">
              High Adjustment Users
            </Heading>
            <Table.Root size="sm">
              <Table.Header>
                <Table.Row bg="bg.surface.high" borderBottom="1px solid" borderColor="border.subtle">
                  <Table.ColumnHeader>User</Table.ColumnHeader>
                  <Table.ColumnHeader>Adjustment Count</Table.ColumnHeader>
                  <Table.ColumnHeader>Total Adjustment</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {highAdjustments.map((user: any) => (
                  <Table.Row key={user.user_id} borderBottom="1px solid" borderColor="border.subtle">
                    <Table.Cell>{user.user_name || "N/A"}</Table.Cell>
                    <Table.Cell>{user.adjustment_count}</Table.Cell>
                    <Table.Cell color="accent.warning">{user.total_adjustment_amount}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>
        </Flex>
      )}
    </Container>
  )
}
