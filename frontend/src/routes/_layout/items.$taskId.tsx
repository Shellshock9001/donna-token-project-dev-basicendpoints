import { Badge, Box, ButtonGroup, Container, Flex, Heading, Text, VStack } from "@chakra-ui/react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { useForm } from "react-hook-form"

import { type TaskParticipantPublic, TaskService, type UserPublic, UsersService } from "@/client"
import { Button } from "@/components/ui/button"
import {
  DialogActionTrigger,
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

export const Route = createFileRoute("/_layout/items/$taskId" as any)({
  component: TaskDetail,
})

function TaskDetail() {
  const params = Route.useParams() as { taskId: string }
  const { taskId } = params
  const queryClient = useQueryClient()
  const currentUser = queryClient.getQueryData<UserPublic>(["currentUser"])
  const { showSuccessToast } = useCustomToast()
  const [isJoining, setIsJoining] = useState(false)

  const { data: task, isLoading } = useQuery({
    queryFn: () => TaskService.getTask({ taskId: parseInt(taskId) }),
    queryKey: ["task", taskId],
  })

  // Check if current user is participating
  const currentUserParticipation = task?.participants?.find(
    (p: TaskParticipantPublic) => p.user_id === currentUser?.id
  )

  // Check if user can manage task (owner or TEAM_MANAGER+)
  const canManageTask = task?.created_by === currentUser?.id || 
    currentUser?.is_superuser || 
    (currentUser as any)?.role === "TEAM_MANAGER" ||
    (currentUser as any)?.role === "MANAGER" ||
    (currentUser as any)?.role === "ADMIN" || 
    (currentUser as any)?.role === "SUPER_ADMIN"


  const joinMutation = useMutation({
    mutationFn: async () => {
      // TODO: Use TaskService.joinTask when SDK is regenerated
      // For now, we'll use a direct fetch
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/${taskId}/join`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token")}`,
          "Content-Type": "application/json",
        },
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.detail || "Failed to join task")
      }
      return response.json()
    },
    onSuccess: () => {
      showSuccessToast("Successfully joined task!")
      queryClient.invalidateQueries({ queryKey: ["task", taskId] })
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
    },
    onError: (err: unknown) => {
      const { showErrorToast } = useCustomToast()
      if (err instanceof Error) {
        showErrorToast(err.message || "Failed to join task")
      } else {
        showErrorToast("Failed to join task")
      }
    },
  })

  const handleJoin = async () => {
    setIsJoining(true)
    try {
      await joinMutation.mutateAsync()
    } finally {
      setIsJoining(false)
    }
  }

  // Check if user can manage participants (MANAGER+)
  const canManageParticipants = currentUser?.is_superuser || 
    (currentUser as any)?.role === "MANAGER" ||
    (currentUser as any)?.role === "ADMIN" || 
    (currentUser as any)?.role === "SUPER_ADMIN"
  
  // Fetch all users for the add participant selector
  const { data: usersData } = useQuery({
    queryFn: () => UsersService.readUsers({ skip: 0, limit: 1000 }),
    queryKey: ["users"],
    enabled: canManageParticipants,
  })
  
  // Create a map of user_id to user info for quick lookup
  const usersMap = new Map<string, UserPublic>()
  usersData?.data?.forEach((user) => {
    usersMap.set(user.id, user)
  })
  
  // Add participant mutation
  const addParticipantMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/${taskId}/participants/${userId}`, {
        method: "PUT",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token")}`,
          "Content-Type": "application/json",
        },
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.detail || "Failed to add participant")
      }
      return response.json()
    },
    onSuccess: () => {
      showSuccessToast("Participant added successfully")
      queryClient.invalidateQueries({ queryKey: ["task", taskId] })
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
    },
    onError: (err: unknown) => {
      const { showErrorToast } = useCustomToast()
      if (err instanceof Error) {
        showErrorToast(err.message || "Failed to add participant")
      } else {
        showErrorToast("Failed to add participant")
      }
    },
  })
  
  // Remove participant mutation
  const removeParticipantMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/${taskId}/participants/${userId}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token")}`,
          "Content-Type": "application/json",
        },
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.detail || "Failed to remove participant")
      }
      return response.json()
    },
    onSuccess: () => {
      showSuccessToast("Participant removed successfully")
      queryClient.invalidateQueries({ queryKey: ["task", taskId] })
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
    },
    onError: (err: unknown) => {
      const { showErrorToast } = useCustomToast()
      if (err instanceof Error) {
        showErrorToast(err.message || "Failed to remove participant")
      } else {
        showErrorToast("Failed to remove participant")
      }
    },
  })
  
  const [selectedUserId, setSelectedUserId] = useState<string>("")
  
  const handleAddParticipant = () => {
    if (selectedUserId) {
      addParticipantMutation.mutate(selectedUserId)
      setSelectedUserId("")
    }
  }
  
  const handleRemoveParticipant = (userId: string) => {
    if (confirm("Are you sure you want to remove this participant?")) {
      removeParticipantMutation.mutate(userId)
    }
  }
  
  // Get users not already participating
  const participatingUserIds = new Set(task?.participants?.map(p => p.user_id) || [])
  const availableUsers = usersData?.data?.filter(user => !participatingUserIds.has(user.id)) || []

  if (isLoading) {
    return (
      <Container maxW="full" p="space.xl">
        <Text color="text.muted">Loading task...</Text>
      </Container>
    )
  }

  if (!task) {
    return (
      <Container maxW="full" p="space.xl">
        <Text color="text.muted">Task not found</Text>
        <Link to="/items" search={{ page: 1, filter: "all" }}>
          <Button variant="ghost" mt="space.md">Back to Tasks</Button>
        </Link>
      </Container>
    )
  }

  const statusColors: Record<string, string> = {
    TO_START: "blue",
    IN_PROGRESS: "orange",
    COMPLETED: "green",
    ARCHIVED: "gray",
  }

  const statusLabels: Record<string, string> = {
    TO_START: "To Start",
    IN_PROGRESS: "In Progress",
    COMPLETED: "Completed",
    ARCHIVED: "Archived",
  }

  // Low contrast difficulty colors matching Calm Bento design
  const difficultyColors: Record<string, string> = {
    EASY: "gray",
    MEDIUM: "gray",
    HARD: "gray",
  }

  const participantStatusColors: Record<string, string> = {
    JOINED: "blue",
    SUBMITTED: "orange",
    CONFIRMED: "green",
    REJECTED: "red",
  }

  return (
    <Container maxW="full" p="space.xl">
      <Link to="/items" search={{ page: 1, filter: "all" }}>
        <Button variant="ghost" size="sm" mb="space.lg">
          ← Back to Tasks
        </Button>
      </Link>

      <Flex direction={{ base: "column", lg: "row" }} gap="space.xl">
        {/* Left: Task Details */}
        <Box flex="1">
          <Box
            bg="bg.surface.low"
            borderRadius="radius.lg"
            border="1px solid"
            borderColor="border.subtle"
            p="space.xl"
            mb="space.lg"
          >
            <Flex justify="space-between" align="start" mb="space.md">
              <Heading fontSize="font.size.2xl" fontWeight="font.weight.semibold" color="text.primary">
                {task.title}
              </Heading>
              <Badge colorPalette={statusColors[task.status || "TO_START"] || "gray"} size="lg">
                {statusLabels[task.status || "TO_START"] || task.status}
              </Badge>
            </Flex>

            {task.description && (
              <Text fontSize="font.size.md" color="text.primary" mb="space.md">
                {task.description}
              </Text>
            )}

            <VStack align="stretch" gap="space.sm" mt="space.lg">
              {task.required_skills && (
                <Flex gap="space.md">
                  <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium" minW="120px">
                    Required Skills:
                  </Text>
                  <Text fontSize="font.size.sm" color="text.primary">{task.required_skills}</Text>
                </Flex>
              )}

              {task.difficulty && (
                <Flex gap="space.md" align="center">
                  <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium" minW="120px">
                    Difficulty:
                  </Text>
                  <Badge 
                    colorPalette={difficultyColors[task.difficulty] || "gray"}
                    bg="rgba(139, 147, 181, 0.15)"
                    color="text.muted"
                    border="1px solid"
                    borderColor="border.subtle"
                    opacity={0.8}
                  >
                    {task.difficulty}
                  </Badge>
                </Flex>
              )}

              <Flex gap="space.md">
                <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium" minW="120px">
                  Reward:
                </Text>
                <Text fontSize="font.size.sm" color="text.primary" fontWeight="font.weight.semibold">
                  {task.reward_total_tokens} tokens
                </Text>
              </Flex>

              <Flex gap="space.md">
                <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium" minW="120px">
                  Openings:
                </Text>
                <Text fontSize="font.size.sm" color="text.primary">
                  {(() => {
                    // Count only non-REJECTED participants (same logic as backend)
                    const participantsCount = task.participants?.filter(p => p.status !== "REJECTED").length || 0
                    const remaining = task.openings - participantsCount
                    return `${remaining} of ${task.openings} remaining (${participantsCount} joined)`
                  })()}
                </Text>
              </Flex>

              {task.deadline && (
                <Flex gap="space.md">
                  <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium" minW="120px">
                    Deadline:
                  </Text>
                  <Text fontSize="font.size.sm" color="text.primary">
                    {new Date(task.deadline).toLocaleDateString()}
                  </Text>
                </Flex>
              )}
            </VStack>
          </Box>

          {/* User Participation Section */}
          <Box
            bg="bg.surface.low"
            borderRadius="radius.lg"
            border="1px solid"
            borderColor="border.subtle"
            p="space.xl"
          >
            <Heading fontSize="font.size.lg" fontWeight="font.weight.semibold" color="text.primary" mb="space.md">
              Your Participation
            </Heading>

            {!currentUserParticipation ? (
              <VStack align="stretch" gap="space.md">
                <Text fontSize="font.size.sm" color="text.muted">
                  You haven't joined this task yet.
                </Text>
                {(() => {
                  // Count only non-REJECTED participants (same logic as backend)
                  const participantsCount = task.participants?.filter(p => p.status !== "REJECTED").length || 0
                  const remaining = task.openings - participantsCount
                  const isFull = remaining <= 0
                  
                  return (
                    <>
                      {isFull && (
                        <Text fontSize="font.size.sm" color="accent.warning">
                          This task is full. No openings remaining.
                        </Text>
                      )}
                      <Button
                        variant="solid"
                        onClick={handleJoin}
                        loading={isJoining}
                        disabled={isJoining || isFull}
                      >
                        {isFull ? "Task Full" : "Join Task"}
                      </Button>
                    </>
                  )
                })()}
              </VStack>
            ) : (
              <VStack align="stretch" gap="space.md">
                <Flex gap="space.md" align="center">
                  <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium">
                    Status:
                  </Text>
                  <Badge colorPalette={participantStatusColors[currentUserParticipation.status] || "gray"}>
                    {currentUserParticipation.status}
                  </Badge>
                </Flex>

                {currentUserParticipation.joined_at && (
                  <Text fontSize="font.size.xs" color="text.muted">
                    Joined: {new Date(currentUserParticipation.joined_at).toLocaleString()}
                  </Text>
                )}

                {currentUserParticipation.submitted_at && (
                  <Text fontSize="font.size.xs" color="text.muted">
                    Submitted: {new Date(currentUserParticipation.submitted_at).toLocaleString()}
                  </Text>
                )}

                {currentUserParticipation.confirmed_at && (
                  <Text fontSize="font.size.xs" color="text.muted">
                    Confirmed: {new Date(currentUserParticipation.confirmed_at).toLocaleString()}
                  </Text>
                )}

                {currentUserParticipation.reward_tokens_awarded && (
                  <Text fontSize="font.size.sm" color="accent.success" fontWeight="font.weight.semibold">
                    Reward: {currentUserParticipation.reward_tokens_awarded} tokens
                  </Text>
                )}

                {currentUserParticipation.status === "JOINED" && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      // TODO: Implement submit functionality
                      showSuccessToast("Submit functionality coming soon")
                    }}
                  >
                    Submit Completion
                  </Button>
                )}
              </VStack>
            )}
          </Box>
        </Box>

        {/* Right: Participants & Management */}
        <Box minW={{ lg: "300px" }}>
          <Box
            bg="bg.surface.low"
            borderRadius="radius.lg"
            border="1px solid"
            borderColor="border.subtle"
            p="space.xl"
          >
            <Heading fontSize="font.size.lg" fontWeight="font.weight.semibold" color="text.primary" mb="space.md">
              Participants ({task.participants?.length || 0})
            </Heading>

            {canManageParticipants && (
              <Box mb="space.md" pb="space.md" borderBottom="1px solid" borderColor="border.subtle">
                <Text fontSize="font.size.sm" color="text.muted" mb="space.sm" fontWeight="font.weight.medium">
                  Add Participant
                </Text>
                <Flex gap="space.sm">
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "10px",
                      border: "1px solid #1C2442",
                      backgroundColor: "#0A1024",
                      color: "#E4ECFF",
                      fontSize: "14px",
                      fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif",
                      appearance: "none",
                      WebkitAppearance: "none",
                      MozAppearance: "none",
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = "#2F81FF"
                      e.target.style.boxShadow = "0 0 0 1px rgba(47,129,255,0.6)"
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = "#1C2442"
                      e.target.style.boxShadow = "none"
                    }}
                  >
                    <option value="" style={{ backgroundColor: "#0A1024", color: "#E4ECFF" }}>Select a user...</option>
                    {availableUsers.map((user) => (
                      <option key={user.id} value={user.id} style={{ backgroundColor: "#0A1024", color: "#E4ECFF" }}>
                        {user.full_name} ({user.email})
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="solid"
                    size="sm"
                    onClick={handleAddParticipant}
                    loading={addParticipantMutation.isPending}
                    disabled={!selectedUserId || addParticipantMutation.isPending}
                  >
                    Add
                  </Button>
                </Flex>
              </Box>
            )}

            {task.participants && task.participants.length > 0 ? (
              <VStack align="stretch" gap="space.sm">
                {task.participants.map((participant: TaskParticipantPublic) => {
                  const user = usersMap.get(participant.user_id)
                  const userName = user ? `${user.full_name} (${user.email})` : `User ${participant.user_id.slice(0, 8)}...`
                  
                  return (
                    <Box
                      key={participant.id}
                      p="space.md"
                      borderRadius="radius.md"
                      bg="bg.surface.high"
                      border="1px solid"
                      borderColor="border.subtle"
                    >
                      <Flex justify="space-between" align="center" mb="space.xs">
                        <Text fontSize="font.size.sm" color="text.primary" fontWeight="font.weight.medium">
                          {userName}
                        </Text>
                        <Flex gap="space.sm" align="center">
                          <Badge colorPalette={participantStatusColors[participant.status] || "gray"} size="sm">
                            {participant.status}
                          </Badge>
                          {canManageParticipants && (
                            <Button
                              variant="ghost"
                              size="xs"
                              colorPalette="red"
                              onClick={() => handleRemoveParticipant(participant.user_id)}
                              loading={removeParticipantMutation.isPending}
                            >
                              Remove
                            </Button>
                          )}
                        </Flex>
                      </Flex>
                      {participant.reward_tokens_awarded && (
                        <Text fontSize="font.size.xs" color="accent.success">
                          {participant.reward_tokens_awarded} tokens
                        </Text>
                      )}
                    </Box>
                  )
                })}
              </VStack>
            ) : (
              <Text fontSize="font.size.sm" color="text.muted">
                No participants yet
              </Text>
            )}

            {canManageTask && (
              <Box mt="space.lg" pt="space.lg" borderTop="1px solid" borderColor="border.subtle">
                <Text fontSize="font.size.sm" color="text.muted" mb="space.md" fontWeight="font.weight.medium">
                  Management
                </Text>
                <VStack align="stretch" gap="space.sm">
                  <Button variant="outline" size="sm">
                    Edit Task
                  </Button>
                  <DeleteTaskButton taskId={parseInt(taskId)} />
                </VStack>
              </Box>
            )}
          </Box>
        </Box>
      </Flex>
    </Container>
  )
}

function DeleteTaskButton({ taskId }: { taskId: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { showSuccessToast } = useCustomToast()
  const {
    handleSubmit,
    formState: { isSubmitting },
  } = useForm()

  const deleteMutation = useMutation({
    mutationFn: async () => {
      return await TaskService.deleteTask({ taskId })
    },
    onSuccess: () => {
      showSuccessToast("Task deleted successfully")
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      setIsOpen(false)
      navigate({ to: "/items", search: { page: 1, filter: "all" } })
    },
    onError: (err) => {
      handleError(err as any)
    },
  })

  const onSubmit = async () => {
    deleteMutation.mutate()
  }

  return (
    <DialogRoot
      size={{ base: "xs", md: "md" }}
      role="alertdialog"
      placement="center"
      open={isOpen}
      onOpenChange={({ open }) => setIsOpen(open)}
    >
      <DialogTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          colorPalette="red"
        >
          Delete Task
        </Button>
      </DialogTrigger>

      <DialogContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogCloseTrigger />
          <DialogHeader>
            <DialogTitle>Delete Task</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <Text mb={4}>
              Are you sure you want to delete this task? This action cannot be undone.
            </Text>
          </DialogBody>

          <DialogFooter gap={2}>
            <ButtonGroup>
              <DialogActionTrigger asChild>
                <Button
                  variant="subtle"
                  colorPalette="gray"
                  disabled={isSubmitting || deleteMutation.isPending}
                >
                  Cancel
                </Button>
              </DialogActionTrigger>
              <Button
                variant="solid"
                colorPalette="red"
                type="submit"
                loading={isSubmitting || deleteMutation.isPending}
              >
                Delete
              </Button>
            </ButtonGroup>
          </DialogFooter>
        </form>
      </DialogContent>
    </DialogRoot>
  )
}

