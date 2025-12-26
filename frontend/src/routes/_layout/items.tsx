import { Box, Container, Flex, Heading, Text } from "@chakra-ui/react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { z } from "zod"

import { TaskService, type UserPublic, type TaskPublic } from "@/client"
import PendingItems from "@/components/Pending/PendingItems"
import CreateTaskDialog from "@/components/Tasks/CreateTaskDialog"
import { ExpandableTaskCard } from "@/components/Tasks/ExpandableTaskCard"
import {
  PaginationItems,
  PaginationNextTrigger,
  PaginationPrevTrigger,
  PaginationRoot,
} from "@/components/ui/pagination.tsx"
import { Button } from "@/components/ui/button"

const tasksSearchSchema = z.object({
  page: z.number().catch(1),
  status: z.string().optional(),
  filter: z.enum(["all", "my_created", "my_participating"]).catch("all"),
})

const PER_PAGE = 10

function getTasksQueryOptions({ page, status, filter, overdue, due_soon }: { page: number; status?: string; filter?: string; overdue?: boolean; due_soon?: boolean }) {
  return {
    queryFn: async () => {
      // Build query params manually since SDK might not have these yet
      const params = new URLSearchParams()
      params.set("skip", String((page - 1) * PER_PAGE))
      params.set("limit", String(PER_PAGE))
      if (overdue !== undefined) params.set("overdue", String(overdue))
      if (due_soon !== undefined) params.set("due_soon", String(due_soon))
      
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/?${params.toString()}`, {
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token")}`,
        },
      })
      if (!response.ok) throw new Error("Failed to fetch tasks")
      return response.json()
    },
    queryKey: ["tasks", { page, status, filter, overdue, due_soon }],
  }
}

export const Route = createFileRoute("/_layout/items")({
  component: Tasks,
  validateSearch: (search) => tasksSearchSchema.parse(search),
})

function Tasks() {
  const queryClient = useQueryClient()
  const currentUser = queryClient.getQueryData<UserPublic>(["currentUser"])
  const navigate = useNavigate({ from: Route.fullPath })
  const { page, status, filter } = Route.useSearch()
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(status)
  const [selectedFilter, setSelectedFilter] = useState<string>(filter || "all")
  const [expandedTaskId, setExpandedTaskId] = useState<number | null>(null)
  const [showOverdue, setShowOverdue] = useState<boolean>(false)
  const [showDueSoon, setShowDueSoon] = useState<boolean>(false)
  const [showNeedsReview, setShowNeedsReview] = useState<boolean>(false)

  const { data, isLoading } = useQuery({
    ...getTasksQueryOptions({ 
      page, 
      status: selectedStatus, 
      filter: selectedFilter,
      overdue: showOverdue ? true : undefined,
      due_soon: showDueSoon ? true : undefined,
    }),
    placeholderData: (prevData) => prevData,
  })

  const setPage = (newPage: number) => {
    navigate({
      to: "/items",
      search: { page: newPage, status: selectedStatus, filter: selectedFilter as "all" | "my_created" | "my_participating" },
    })
  }

  const handleStatusFilter = (newStatus: string | undefined) => {
    setSelectedStatus(newStatus)
    navigate({
      to: "/items",
      search: { page: 1, status: newStatus, filter: selectedFilter as "all" | "my_created" | "my_participating" },
    })
  }

  const handleFilterChange = (newFilter: "all" | "my_created" | "my_participating") => {
    setSelectedFilter(newFilter)
    navigate({
      to: "/items",
      search: { page: 1, status: selectedStatus, filter: newFilter },
    })
  }

  const tasks = data?.data ?? []
  const count = data?.count ?? 0

  // Fetch participation data for tasks when "my_participating" filter is active
  const { data: participationData, isLoading: isLoadingParticipation } = useQuery({
    queryFn: async () => {
      if (selectedFilter !== "my_participating" || !currentUser?.id || tasks.length === 0) {
        return new Map<number, boolean>()
      }
      
      // Fetch task details for each task to check if user is participating
      const participationMap = new Map<number, boolean>()
      
      await Promise.all(
        tasks.map(async (task: TaskPublic) => {
          try {
            const taskDetail = await TaskService.getTask({ taskId: task.id })
            const isParticipating = taskDetail.participants?.some(
              (p) => p.user_id === currentUser.id
            ) || false
            participationMap.set(task.id, isParticipating)
          } catch (error) {
            // If we can't fetch the task, assume user is not participating
            participationMap.set(task.id, false)
          }
        })
      )
      
      return participationMap
    },
    queryKey: ["task-participation", tasks.map((t: TaskPublic) => t.id).sort().join(","), currentUser?.id, selectedFilter],
    enabled: selectedFilter === "my_participating" && tasks.length > 0 && !!currentUser?.id,
  })

  // Fetch task details for "Needs Review" filter
  const { data: needsReviewData, isLoading: isLoadingNeedsReview } = useQuery({
    queryFn: async () => {
      if (!showNeedsReview || tasks.length === 0) {
        return new Map<number, boolean>()
      }
      
      // Fetch task details for each task to check if it has SUBMITTED participants
      const needsReviewMap = new Map<number, boolean>()
      
      await Promise.all(
        tasks.map(async (task: TaskPublic) => {
          try {
            const taskDetail = await TaskService.getTask({ taskId: task.id })
            const hasSubmitted = taskDetail.participants?.some(
              (p) => p.status === "SUBMITTED"
            ) || false
            needsReviewMap.set(task.id, hasSubmitted)
          } catch (error) {
            // If we can't fetch the task, assume it doesn't need review
            needsReviewMap.set(task.id, false)
          }
        })
      )
      
      return needsReviewMap
    },
    queryKey: ["task-needs-review", tasks.map((t: TaskPublic) => t.id).sort().join(","), showNeedsReview],
    enabled: showNeedsReview && tasks.length > 0,
  })

  // Filter tasks client-side
  let filteredTasks = tasks.filter((task: TaskPublic & { is_overdue?: boolean; is_due_soon?: boolean }) => {
    // Filter by status
    if (selectedStatus && task.status !== selectedStatus) return false
    
    // Filter by creator
    if (selectedFilter === "my_created" && task.created_by !== currentUser?.id) return false
    
    // Filter by participation - only show tasks where user has joined
    if (selectedFilter === "my_participating") {
      if (isLoadingParticipation) return false // Don't show anything while loading
      return participationData?.get(task.id) === true
    }
    
    // Filter by "Needs Review" - only show tasks with SUBMITTED participants
    if (showNeedsReview) {
      if (isLoadingNeedsReview) return false // Don't show anything while loading
      return needsReviewData?.get(task.id) === true
    }
    
    return true
  })
  
  // Sort: Overdue and Due Soon float to top when "All Tasks" is selected
  if (selectedFilter === "all" && !selectedStatus) {
    filteredTasks = [...filteredTasks].sort((a: TaskPublic & { is_overdue?: boolean; is_due_soon?: boolean }, b: TaskPublic & { is_overdue?: boolean; is_due_soon?: boolean }) => {
      const aOverdue = a.is_overdue ? 1 : 0
      const bOverdue = b.is_overdue ? 1 : 0
      const aDueSoon = a.is_due_soon ? 1 : 0
      const bDueSoon = b.is_due_soon ? 1 : 0
      
      // Overdue first, then due soon, then others
      if (aOverdue !== bOverdue) return bOverdue - aOverdue
      if (aDueSoon !== bDueSoon) return bDueSoon - aDueSoon
      return 0
    })
  }

  // Check if user can create tasks (TEAM_MANAGER, MANAGER, ADMIN, SUPER_ADMIN)
  const canCreateTask = currentUser?.is_superuser || 
    (currentUser as any)?.role === "TEAM_MANAGER" ||
    (currentUser as any)?.role === "MANAGER" ||
    (currentUser as any)?.role === "ADMIN" || 
    (currentUser as any)?.role === "SUPER_ADMIN"

  if (isLoading) {
    return (
      <Container maxW="full" p="space.xl">
        <Heading size="lg" pt="space.2xl" pb="space.lg" color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.2xl" mb="space.lg">
          Tasks
        </Heading>
        <PendingItems />
      </Container>
    )
  }

  return (
    <Container maxW="full" p="space.xl">
      <Flex justify="space-between" align="center" mb="space.lg">
        <Heading 
          size="lg" 
          pt="space.2xl"
          pb="space.lg"
          color="text.primary"
          fontWeight="font.weight.semibold"
          fontSize="font.size.2xl"
        >
          Tasks
        </Heading>
        {canCreateTask && (
          <CreateTaskDialog>
            <Button variant="solid" size="md">
              Create Task
            </Button>
          </CreateTaskDialog>
        )}
      </Flex>

      {/* Filters */}
      <Box
        bg="bg.surface.low"
        borderRadius="radius.lg"
        border="1px solid"
        borderColor="border.subtle"
        p="space.md"
        mb="space.lg"
      >
        <Flex gap="space.md" align="center" flexWrap="wrap">
          <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium">
            Filter:
          </Text>
          <Button
            variant={selectedFilter === "all" ? "solid" : "ghost"}
            size="sm"
            onClick={() => handleFilterChange("all")}
          >
            All Tasks
          </Button>
          <Button
            variant={selectedFilter === "my_created" ? "solid" : "ghost"}
            size="sm"
            onClick={() => handleFilterChange("my_created")}
          >
            My Created
          </Button>
          <Button
            variant={selectedFilter === "my_participating" ? "solid" : "ghost"}
            size="sm"
            onClick={() => handleFilterChange("my_participating")}
          >
            I'm Participating
          </Button>

          <Box ml="auto" />
          
          <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium">
            Status:
          </Text>
          <Button
            variant={!selectedStatus ? "solid" : "ghost"}
            size="sm"
            onClick={() => handleStatusFilter(undefined)}
          >
            All
          </Button>
          <Button
            variant={selectedStatus === "TO_START" ? "solid" : "ghost"}
            size="sm"
            onClick={() => handleStatusFilter("TO_START")}
          >
            To Start
          </Button>
          <Button
            variant={selectedStatus === "IN_PROGRESS" ? "solid" : "ghost"}
            size="sm"
            onClick={() => handleStatusFilter("IN_PROGRESS")}
          >
            In Progress
          </Button>
          <Button
            variant={selectedStatus === "COMPLETED" ? "solid" : "ghost"}
            size="sm"
            onClick={() => handleStatusFilter("COMPLETED")}
          >
            Completed
          </Button>
          <Button
            variant={showNeedsReview ? "solid" : "ghost"}
            size="sm"
            colorPalette={showNeedsReview ? "orange" : "gray"}
            onClick={() => {
              setShowNeedsReview(!showNeedsReview)
              setShowOverdue(false) // Clear other filters
              setShowDueSoon(false)
            }}
          >
            Needs Review
          </Button>
          <Button
            variant={showOverdue ? "solid" : "ghost"}
            size="sm"
            colorPalette={showOverdue ? "red" : "gray"}
            onClick={() => {
              setShowOverdue(!showOverdue)
              setShowNeedsReview(false) // Clear needs review when overdue is selected
              setShowDueSoon(false) // Clear due soon when overdue is selected
            }}
          >
            Overdue
          </Button>
        </Flex>
      </Box>

      {/* Task Grid */}
      <Box
        display="grid"
        gridTemplateColumns={{ base: "1fr", md: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" }}
        gap="space.lg"
        mb="space.xl"
      >
        {filteredTasks.map((task: TaskPublic & { is_overdue?: boolean; is_due_soon?: boolean }) => (
          <ExpandableTaskCard 
            key={task.id} 
            task={task} 
            isExpanded={expandedTaskId === task.id}
            onToggleExpand={() => setExpandedTaskId(expandedTaskId === task.id ? null : task.id)}
          />
        ))}
      </Box>

      {filteredTasks.length === 0 && !isLoadingParticipation && (
        <Box
          bg="bg.surface.low"
          borderRadius="radius.lg"
          border="1px solid"
          borderColor="border.subtle"
          p="space.2xl"
          textAlign="center"
        >
          <Text fontSize="font.size.lg" color="text.muted">
            {selectedFilter === "my_participating" 
              ? "You haven't joined any tasks yet. Click on a task to view details and join."
              : "No tasks found"}
          </Text>
        </Box>
      )}
      
      {isLoadingParticipation && selectedFilter === "my_participating" && (
        <Box
          bg="bg.surface.low"
          borderRadius="radius.lg"
          border="1px solid"
          borderColor="border.subtle"
          p="space.2xl"
          textAlign="center"
        >
          <Text fontSize="font.size.lg" color="text.muted">
            Loading your tasks...
          </Text>
        </Box>
      )}

      {/* Pagination */}
      {count > PER_PAGE && (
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
      )}
    </Container>
  )
}


