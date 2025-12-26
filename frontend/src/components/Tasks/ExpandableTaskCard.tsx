import { Badge, Box, ButtonGroup, Flex, Heading, Text, VStack } from "@chakra-ui/react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { useForm } from "react-hook-form"

import { type TaskParticipantPublic, TaskService, type TaskPublic, type UserPublic, UsersService } from "@/client"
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
import { ReviewSubmissionDialog } from "@/components/Tasks/ReviewSubmissionDialog"
import { TaskSubmissionDialog } from "@/components/Tasks/TaskSubmissionDialog"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

interface ExpandableTaskCardProps {
  task: TaskPublic
  isExpanded: boolean
  onToggleExpand: () => void
}

export function ExpandableTaskCard({ task, isExpanded, onToggleExpand }: ExpandableTaskCardProps) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const currentUser = queryClient.getQueryData<UserPublic>(["currentUser"])
  const { showSuccessToast } = useCustomToast()
  const [isJoining, setIsJoining] = useState(false)
  const [isSubmissionDialogOpen, setIsSubmissionDialogOpen] = useState(false)
  const [reviewDialog, setReviewDialog] = useState<{
    open: boolean
    mode: "confirm" | "reject"
    participant: TaskParticipantPublic | null
  }>({
    open: false,
    mode: "confirm",
    participant: null,
  })

  // Fetch full task details when expanded
  const { data: taskDetail, isLoading: isLoadingDetail } = useQuery({
    queryFn: () => TaskService.getTask({ taskId: task.id }),
    queryKey: ["task", task.id],
    enabled: isExpanded,
    staleTime: 10000,
  })

  const fullTask = taskDetail || task

  // Check if current user is participating
  const currentUserParticipation = taskDetail?.participants?.find(
    (p: TaskParticipantPublic) => p.user_id === currentUser?.id
  )

  // Check if user can manage task (owner or TEAM_MANAGER+)
  const canManageTask = fullTask.created_by === currentUser?.id || 
    currentUser?.is_superuser || 
    (currentUser as any)?.role === "TEAM_MANAGER" ||
    (currentUser as any)?.role === "MANAGER" ||
    (currentUser as any)?.role === "ADMIN" || 
    (currentUser as any)?.role === "SUPER_ADMIN"

  // Check if user can manage participants (MANAGER+)
  const canManageParticipants = currentUser?.is_superuser || 
    (currentUser as any)?.role === "MANAGER" ||
    (currentUser as any)?.role === "ADMIN" || 
    (currentUser as any)?.role === "SUPER_ADMIN"

  // Fetch all users for the add participant selector
  const { data: usersData } = useQuery({
    queryFn: () => UsersService.readUsers({ skip: 0, limit: 1000 }),
    queryKey: ["users"],
    enabled: isExpanded && canManageParticipants,
  })

  // Create a map of user_id to user info for quick lookup
  const usersMap = new Map<string, UserPublic>()
  usersData?.data?.forEach((user) => {
    usersMap.set(user.id, user)
  })

  // Join mutation
  const joinMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/${task.id}/join`, {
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
      queryClient.invalidateQueries({ queryKey: ["task", task.id] })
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

  // Add participant mutation
  const addParticipantMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/${task.id}/participants/${userId}`, {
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
      queryClient.invalidateQueries({ queryKey: ["task", task.id] })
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
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/${task.id}/participants/${userId}`, {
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
      queryClient.invalidateQueries({ queryKey: ["task", task.id] })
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

  // Review mutation (confirm/reject)
  const reviewMutation = useMutation({
    mutationFn: async ({ userId, action, reviewNotes, rewardAmount }: { userId: string; action: "confirm" | "reject"; reviewNotes?: string; rewardAmount?: number }) => {
      const endpoint = action === "confirm" 
        ? `${import.meta.env.VITE_API_URL}/api/v1/task/${task.id}/participants/${userId}/confirm`
        : `${import.meta.env.VITE_API_URL}/api/v1/task/${task.id}/participants/${userId}/reject`
      
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${localStorage.getItem("access_token")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          review_notes: reviewNotes || undefined,
          reward_tokens_awarded: action === "confirm" ? (rewardAmount || task.reward_total_tokens) : undefined,
        }),
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.detail || `Failed to ${action} submission`)
      }
      return response.json()
    },
    onSuccess: () => {
      // Success message is handled by handleReviewSubmit
      queryClient.invalidateQueries({ queryKey: ["task", task.id] })
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["ledger"] })
    },
    onError: (err: unknown) => {
      const { showErrorToast } = useCustomToast()
      if (err instanceof Error) {
        showErrorToast(err.message || "Failed to review submission")
      } else {
        showErrorToast("Failed to review submission")
      }
    },
  })

  const handleConfirmSubmission = (participant: TaskParticipantPublic) => {
    setReviewDialog({
      open: true,
      mode: "confirm",
      participant,
    })
  }

  const handleRejectSubmission = (participant: TaskParticipantPublic) => {
    setReviewDialog({
      open: true,
      mode: "reject",
      participant,
    })
  }

  const handleReviewSubmit = async (reviewNotes?: string) => {
    if (!reviewDialog.participant) return

    const rewardAmount =
      reviewDialog.mode === "confirm" ? task.reward_total_tokens : undefined

    await reviewMutation.mutateAsync({
      userId: reviewDialog.participant.user_id,
      action: reviewDialog.mode,
      reviewNotes,
      rewardAmount,
    })

    // Show success message with details
    if (reviewDialog.mode === "confirm") {
      showSuccessToast(
        `Submission confirmed and ${rewardAmount || task.reward_total_tokens} tokens awarded`
      )
    } else {
      showSuccessToast("Submission rejected")
    }
  }

  // Get users not already participating
  const participatingUserIds = new Set(taskDetail?.participants?.map(p => p.user_id) || [])
  const availableUsers = usersData?.data?.filter(user => !participatingUserIds.has(user.id)) || []

  const handleCardClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.closest('[data-delete-button]') || target.closest('[data-expand-button]') || target.closest('button') || target.closest('select')) {
      return
    }
    onToggleExpand()
  }

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation()
  }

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

  // Calculate remaining openings
  const participantsCount = taskDetail?.participants?.filter(p => p.status !== "REJECTED").length || 0
  const remaining = task.openings - participantsCount
  const isFull = remaining <= 0

  return (
    <Box
      bg="bg.surface.low"
      borderRadius="radius.lg"
      border="1px solid"
      borderColor={isExpanded ? "border.strong" : "border.subtle"}
      p="space.lg"
      onClick={handleCardClick}
      _hover={{
        borderColor: "border.strong",
      }}
      transition="all 0.3s ease"
      cursor="pointer"
      position="relative"
      overflow="hidden"
      _before={{
        content: '""',
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: isExpanded ? "2px" : "0px",
        background: isExpanded ? "linear-gradient(90deg, #2F81FF 0%, #7A4DFF 100%)" : "transparent",
        transition: "height 0.3s ease",
        zIndex: 1,
      }}
      style={{
        // Subtle grid pattern in header area (very low opacity) - only when expanded
        backgroundImage: isExpanded 
          ? "radial-gradient(circle at 2px 2px, rgba(47,129,255,0.03) 1px, transparent 0), linear-gradient(to bottom, rgba(47,129,255,0.02) 0%, transparent 60px)"
          : "none",
        backgroundSize: isExpanded ? "20px 20px, 100% 100%" : "auto",
        backgroundPosition: isExpanded ? "0 0, 0 0" : "0 0",
      }}
    >
      {/* Collapsed View */}
      <Flex direction="column" gap="space.md">
        <Flex justify="space-between" align="start">
          <Flex direction="column" gap="space.xs" flex="1">
            <Flex gap="space.sm" align="center" flexWrap="wrap">
              <Heading fontSize="font.size.lg" fontWeight="font.weight.semibold" color="text.primary">
                {task.title}
              </Heading>
              {(task as any).is_overdue && (
                <Badge 
                  colorPalette="red" 
                  size="sm"
                  bg="rgba(255, 75, 92, 0.2)"
                  color="accent.danger"
                  border="1px solid"
                  borderColor="accent.danger"
                  opacity={0.9}
                  fontWeight="font.weight.medium"
                  style={{
                    fontFamily: "var(--chakra-fonts-code)",
                    letterSpacing: "0.05em",
                    fontSize: "11px",
                  }}
                >
                  Overdue
                </Badge>
              )}
              {(task as any).is_due_soon && !(task as any).is_overdue && (
                <Badge 
                  colorPalette="orange" 
                  size="sm"
                  bg="rgba(255, 200, 87, 0.2)"
                  color="accent.warning"
                  border="1px solid"
                  borderColor="accent.warning"
                  opacity={0.9}
                  fontWeight="font.weight.medium"
                  style={{
                    fontFamily: "var(--chakra-fonts-code)",
                    letterSpacing: "0.05em",
                    fontSize: "11px",
                  }}
                >
                  Due Soon
                </Badge>
              )}
              {currentUserParticipation?.status === "SUBMITTED" && (
                <Badge 
                  colorPalette="orange" 
                  size="sm"
                  bg="rgba(255, 200, 87, 0.25)"
                  color="accent.warning"
                  border="1px solid"
                  borderColor="rgba(255, 200, 87, 0.5)"
                  opacity={1}
                  fontWeight="font.weight.medium"
                  style={{
                    fontFamily: "var(--chakra-fonts-code)",
                    letterSpacing: "0.05em",
                    fontSize: "11px",
                  }}
                >
                  Waiting for review
                </Badge>
              )}
              {canManageTask && (task as any).pending_submissions_count > 0 && (
                <Badge 
                  colorPalette="orange" 
                  size="sm"
                  bg="rgba(255, 200, 87, 0.25)"
                  color="accent.warning"
                  border="1px solid"
                  borderColor="rgba(255, 200, 87, 0.5)"
                  opacity={1}
                  fontWeight="font.weight.medium"
                  cursor="pointer"
                  onClick={(e) => {
                    e.stopPropagation()
                    navigate({
                      to: "/submissions" as any,
                      search: { page: 1, task_id: task.id } as any,
                    })
                  }}
                  style={{
                    fontFamily: "var(--chakra-fonts-code)",
                    letterSpacing: "0.05em",
                    fontSize: "11px",
                  }}
                >
                  {(task as any).pending_submissions_count} pending
                </Badge>
              )}
            </Flex>
            {task.description && (
              <Text fontSize="font.size.sm" color="text.muted" mt="space.xs">
                {isExpanded ? task.description : (task.description.length > 100 ? `${task.description.substring(0, 100)}...` : task.description)}
              </Text>
            )}
          </Flex>
          <Flex gap="space.sm" align="center">
            {canManageTask && (
              <Box onClick={handleDeleteClick} data-delete-button>
                <DeleteTaskConfirmation taskId={task.id} onDeleteClick={handleDeleteClick} isDeleting={false} />
              </Box>
            )}
            <Button
              variant="ghost"
              size="md"
              onClick={(e) => {
                e.stopPropagation()
                onToggleExpand()
              }}
              data-expand-button
              fontSize="font.size.lg"
              fontWeight="font.weight.semibold"
              minW="36px"
              h="36px"
              p="0"
            >
              {isExpanded ? "−" : "+"}
            </Button>
          </Flex>
        </Flex>

        <Flex gap="space.md" flexWrap="wrap" align="center">
          {task.difficulty && (
            <Badge 
              colorPalette={difficultyColors[task.difficulty] || "gray"} 
              size="sm"
              bg="rgba(139, 147, 181, 0.25)"
              color="text.primary"
              border="1px solid"
              borderColor="border.subtle"
              opacity={1}
              fontWeight="font.weight.medium"
              style={{
                fontFamily: "var(--chakra-fonts-code)",
                letterSpacing: "0.05em",
                fontSize: "11px",
              }}
            >
              {task.difficulty}
            </Badge>
          )}
          <Text 
            fontSize="font.size.xs" 
            color="text.muted"
            style={{
              fontFamily: "var(--chakra-fonts-code)",
              letterSpacing: "0.03em",
              opacity: 0.8,
            }}
          >
            {task.reward_total_tokens} tokens
          </Text>
          <Text 
            fontSize="font.size.xs" 
            color="text.muted"
            style={{
              fontFamily: "var(--chakra-fonts-code)",
              letterSpacing: "0.03em",
              opacity: 0.8,
            }}
          >
            {taskDetail && remaining >= 0
              ? `${remaining} of ${task.openings} remaining`
              : `${task.openings} openings`}
          </Text>
        </Flex>

        {task.deadline && (
          <Text fontSize="font.size.xs" color="text.muted">
            Deadline: {new Date(task.deadline).toLocaleDateString()}
          </Text>
        )}
      </Flex>

      {/* Expanded View */}
      {isExpanded && (
        <Box
          mt="space.lg"
          pt="space.lg"
          borderTop="1px solid"
          borderColor="border.subtle"
          animation="slideDown 0.3s ease"
        >
          {isLoadingDetail ? (
            <Text color="text.muted">Loading details...</Text>
          ) : (
            <VStack align="stretch" gap="space.lg">
              {/* Full Task Details */}
              {fullTask.required_skills && (
                <Box>
                  <Text fontSize="font.size.sm" color="text.muted" fontWeight="font.weight.medium" mb="space.xs">
                    Required Skills:
                  </Text>
                  <Text fontSize="font.size.sm" color="text.primary">{fullTask.required_skills}</Text>
                </Box>
              )}

              <Flex gap="space.md" flexWrap="wrap">
                <Box>
                  <Text 
                    fontSize="font.size.xs" 
                    color="text.muted" 
                    mb="space.xs"
                    style={{
                      fontFamily: "var(--chakra-fonts-code)",
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                      opacity: 0.7,
                    }}
                  >
                    Reward
                  </Text>
                  <Text fontSize="font.size.sm" color="text.primary" fontWeight="font.weight.semibold">
                    {fullTask.reward_total_tokens} tokens
                  </Text>
                </Box>
                <Box>
                  <Text 
                    fontSize="font.size.xs" 
                    color="text.muted" 
                    mb="space.xs"
                    style={{
                      fontFamily: "var(--chakra-fonts-code)",
                      letterSpacing: "0.05em",
                      textTransform: "uppercase",
                      opacity: 0.7,
                    }}
                  >
                    Openings
                  </Text>
                  <Text fontSize="font.size.sm" color="text.primary">
                    {remaining} of {fullTask.openings} remaining ({participantsCount} joined)
                  </Text>
                </Box>
                {fullTask.deadline && (
                  <Box>
                    <Text 
                      fontSize="font.size.xs" 
                      color="text.muted" 
                      mb="space.xs"
                      style={{
                        fontFamily: "var(--chakra-fonts-code)",
                        letterSpacing: "0.05em",
                        textTransform: "uppercase",
                        opacity: 0.7,
                      }}
                    >
                      Deadline
                    </Text>
                    <Text fontSize="font.size.sm" color="text.primary">
                      {new Date(fullTask.deadline).toLocaleDateString()}
                    </Text>
                  </Box>
                )}
              </Flex>

              {/* Participation Section */}
              <Box
                bg="bg.surface.high"
                borderRadius="radius.md"
                border="1px solid"
                borderColor="border.subtle"
                p="space.md"
              >
                <Heading fontSize="font.size.md" fontWeight="font.weight.semibold" color="text.primary" mb="space.sm">
                  Your Participation
                </Heading>

                {!currentUserParticipation ? (
                  <VStack align="stretch" gap="space.sm">
                    <Text fontSize="font.size.sm" color="text.muted">
                      You haven't joined this task yet.
                    </Text>
                    {isFull && (
                      <Text fontSize="font.size.sm" color="accent.warning">
                        This task is full. No openings remaining.
                      </Text>
                    )}
                    <Flex gap="space.sm">
                      <Button
                        variant="solid"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleJoin()
                        }}
                        loading={isJoining}
                        disabled={isJoining || isFull}
                        flex="1"
                      >
                        {isFull ? "Task Full" : "Join Task"}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation()
                          // TODO: Implement decline functionality
                          showSuccessToast("Decline functionality coming soon")
                        }}
                        flex="1"
                      >
                        Decline
                      </Button>
                    </Flex>
                  </VStack>
                ) : currentUserParticipation.status === "SUBMITTED" ? (
                  // Compact view for SUBMITTED status - no duplication
                  <VStack gap="space.sm" align="stretch">
                    <Flex gap="space.sm" align="center" flexWrap="wrap">
                      <Badge colorPalette="orange" size="sm">SUBMITTED</Badge>
                      {currentUserParticipation.submitted_at && (
                        <Text fontSize="font.size.xs" color="text.muted">
                          {new Date(currentUserParticipation.submitted_at).toLocaleString()}
                        </Text>
                      )}
                    </Flex>
                    <Text fontSize="font.size.xs" color="text.muted" fontStyle="italic">
                      Waiting for manager review...
                    </Text>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        // Scroll to participant row in Participants section
                        const participantRow = document.getElementById(`participant-${currentUserParticipation.user_id}`)
                        if (participantRow) {
                          participantRow.scrollIntoView({ behavior: "smooth", block: "center" })
                          // Highlight briefly
                          participantRow.style.transition = "background-color 0.3s"
                          participantRow.style.backgroundColor = "var(--chakra-colors-bg-surface-high)"
                          setTimeout(() => {
                            participantRow.style.backgroundColor = ""
                          }, 2000)
                        }
                      }}
                    >
                      View Submission
                    </Button>
                  </VStack>
                ) : (
                  // Full details for other statuses
                  <VStack align="stretch" gap="space.sm">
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

                    {currentUserParticipation.submitted_at && currentUserParticipation.status !== "SUBMITTED" && (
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
                      <>
                        <Button
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation()
                            setIsSubmissionDialogOpen(true)
                          }}
                        >
                          Submit Completion
                        </Button>
                        <TaskSubmissionDialog
                          taskId={task.id}
                          isOpen={isSubmissionDialogOpen}
                          onOpenChange={setIsSubmissionDialogOpen}
                          onSuccess={() => {
                            // Refresh task details after submission
                            queryClient.invalidateQueries({ queryKey: ["task", task.id] })
                          }}
                        />
                      </>
                    )}
                  </VStack>
                )}
              </Box>

              {/* Participants List (Managers+) */}
              {canManageParticipants && taskDetail && (
                <Box
                  bg="bg.surface.high"
                  borderRadius="radius.md"
                  border="1px solid"
                  borderColor="border.subtle"
                  p="space.md"
                >
                  <Heading fontSize="font.size.md" fontWeight="font.weight.semibold" color="text.primary" mb="space.sm">
                    Participants ({taskDetail.participants?.length || 0})
                  </Heading>

                  {/* Add Participant */}
                  <Box mb="space.md" pb="space.md" borderBottom="1px solid" borderColor="border.subtle">
                    <Flex gap="space.sm">
                      <select
                        value={selectedUserId}
                        onChange={(e) => setSelectedUserId(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          flex: 1,
                          padding: "8px 12px",
                          borderRadius: "10px",
                          border: "1px solid #1C2442",
                          backgroundColor: "#0A1024",
                          color: "#E4ECFF",
                          fontSize: "14px",
                          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif",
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
                        onClick={(e) => {
                          e.stopPropagation()
                          handleAddParticipant()
                        }}
                        loading={addParticipantMutation.isPending}
                        disabled={!selectedUserId || addParticipantMutation.isPending}
                      >
                        Add
                      </Button>
                    </Flex>
                  </Box>

                  {/* Participants List */}
                  {taskDetail.participants && taskDetail.participants.length > 0 ? (
                    <VStack align="stretch" gap="space.sm">
                      {taskDetail.participants.map((participant: TaskParticipantPublic) => {
                        const user = usersMap.get(participant.user_id)
                        
                        return (
                          <Box
                            key={participant.id}
                            id={`participant-${participant.user_id}`}
                            p="space.md"
                            borderRadius="radius.sm"
                            bg="bg.surface.low"
                            border="1px solid"
                            borderColor="border.subtle"
                          >
                            {/* Top Row: Name, Email, Status, Timestamp */}
                            <Flex justify="space-between" align="start" mb="space.md" flexWrap="wrap" gap="space.sm">
                              <VStack align="start" gap="space.xs" flex="1" minW="200px">
                                <Text fontSize="font.size.sm" fontWeight="font.weight.semibold" color="text.primary">
                                  {user?.full_name || `User ${participant.user_id.slice(0, 8)}...`}
                                </Text>
                                <Text fontSize="font.size.xs" color="text.muted">
                                  {user?.email || "No email"}
                                </Text>
                              </VStack>
                              <Flex gap="space.sm" align="center" flexWrap="wrap">
                                <Badge colorPalette={participantStatusColors[participant.status] || "gray"} size="sm">
                                  {participant.status}
                                </Badge>
                                {participant.submitted_at && (
                                  <Text fontSize="font.size.xs" color="text.muted">
                                    {new Date(participant.submitted_at).toLocaleString()}
                                  </Text>
                                )}
                                {canManageParticipants && participant.status !== "SUBMITTED" && participant.status !== "REJECTED" && (
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    colorPalette="red"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleRemoveParticipant(participant.user_id)
                                    }}
                                    loading={removeParticipantMutation.isPending}
                                  >
                                    Remove
                                  </Button>
                                )}
                              </Flex>
                            </Flex>

                            {/* Submission Details (for SUBMITTED status) */}
                            {participant.status === "SUBMITTED" && (participant.submission_notes || participant.submission_url || participant.completion_image_path) && (
                              <Box
                                bg="bg.surface.high"
                                borderRadius="radius.sm"
                                p="space.md"
                                mb="space.md"
                                border="1px solid"
                                borderColor="border.strong"
                              >
                                <Text fontSize="font.size.xs" color="text.muted" mb="space.sm" fontWeight="font.weight.semibold" textTransform="uppercase" letterSpacing="0.05em">
                                  Submission Details
                                </Text>
                                {participant.submission_notes && (
                                  <Text fontSize="font.size.md" color="text.primary" mb="space.sm" lineHeight="1.6">
                                    {participant.submission_notes}
                                  </Text>
                                )}
                                <Flex gap="space.sm" flexWrap="wrap" align="center">
                                  {participant.submission_url && (
                                    <a
                                      href={participant.submission_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      style={{ display: "inline-block", textDecoration: "none" }}
                                    >
                                      <Badge
                                        colorPalette="blue"
                                        size="sm"
                                        cursor="pointer"
                                        _hover={{ opacity: 0.8 }}
                                      >
                                        Proof Link
                                      </Badge>
                                    </a>
                                  )}
                                  {participant.completion_image_path && (
                                    <Badge colorPalette="gray" size="sm">
                                      Image Uploaded
                                    </Badge>
                                  )}
                                </Flex>
                              </Box>
                            )}

                            {/* Review Notes (for CONFIRMED/REJECTED) */}
                            {(participant.status === "CONFIRMED" || participant.status === "REJECTED") && participant.review_notes && (
                              <Box
                                bg={participant.status === "CONFIRMED" ? "rgba(34,197,94,0.1)" : "rgba(255,75,92,0.1)"}
                                borderRadius="radius.sm"
                                p="space.sm"
                                mb="space.md"
                                border="1px solid"
                                borderColor={participant.status === "CONFIRMED" ? "rgba(34,197,94,0.3)" : "rgba(255,75,92,0.3)"}
                              >
                                <Text fontSize="font.size.xs" color="text.muted" mb="space.xs" fontWeight="font.weight.medium">
                                  Review Notes:
                                </Text>
                                <Text fontSize="font.size.sm" color="text.primary">
                                  {participant.review_notes}
                                </Text>
                                {participant.reward_tokens_awarded && participant.status === "CONFIRMED" && (
                                  <Text fontSize="font.size.sm" color="accent.success" fontWeight="font.weight.semibold" mt="space.xs">
                                    {participant.reward_tokens_awarded} tokens awarded
                                  </Text>
                                )}
                              </Box>
                            )}

                            {/* Review Actions (for SUBMITTED status) */}
                            {participant.status === "SUBMITTED" && (
                              <Flex gap="space.sm" mt="space.sm">
                                <Button
                                  variant="solid"
                                  colorPalette="green"
                                  size="sm"
                                  flex="1"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleConfirmSubmission(participant)
                                  }}
                                  disabled={reviewMutation.isPending}
                                >
                                  Confirm & Award
                                </Button>
                                <Button
                                  variant="outline"
                                  colorPalette="red"
                                  size="sm"
                                  flex="1"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleRejectSubmission(participant)
                                  }}
                                  disabled={reviewMutation.isPending}
                                >
                                  Reject
                                </Button>
                              </Flex>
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
                </Box>
              )}

              {/* Management Controls */}
              {canManageTask && (
                <Box
                  bg="bg.surface.high"
                  borderRadius="radius.md"
                  border="1px solid"
                  borderColor="border.subtle"
                  p="space.md"
                >
                  <Text fontSize="font.size.sm" color="text.muted" mb="space.sm" fontWeight="font.weight.medium">
                    Management
                  </Text>
                  <VStack align="stretch" gap="space.sm">
                    <Button variant="outline" size="sm" onClick={(e) => e.stopPropagation()}>
                      Edit Task
                    </Button>
                    <DeleteTaskButton taskId={task.id} />
                  </VStack>
                </Box>
              )}
            </VStack>
          )}
        </Box>
      )}

      {/* Review Submission Dialog */}
      {reviewDialog.participant && (
        <ReviewSubmissionDialog
          isOpen={reviewDialog.open}
          onOpenChange={(open) => setReviewDialog({ ...reviewDialog, open })}
          mode={reviewDialog.mode}
          participant={reviewDialog.participant}
          task={task}
          rewardAmount={task.reward_total_tokens}
          participantName={usersMap.get(reviewDialog.participant.user_id)?.full_name || `User ${reviewDialog.participant.user_id.slice(0, 8)}...`}
          onSubmit={handleReviewSubmit}
        />
      )}
    </Box>
  )
}

function DeleteTaskConfirmation({ 
  taskId, 
  onDeleteClick,
  isDeleting 
}: { 
  taskId: number
  onDeleteClick: (e: React.MouseEvent) => void
  isDeleting: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)
  const queryClient = useQueryClient()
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
        <Box
          as="button"
          onClick={(e) => {
            e.stopPropagation()
            onDeleteClick(e)
          }}
          fontSize="font.size.xs"
          color="text.muted"
          opacity={0.4}
          px="space.sm"
          py="space.xs"
          borderRadius="radius.sm"
          bg="transparent"
          border="none"
          cursor={isDeleting ? "not-allowed" : "pointer"}
          transition="all 0.2s ease"
          _hover={{
            color: "text.muted",
            opacity: 0.7,
            bg: "rgba(255, 75, 92, 0.08)",
          }}
          _active={{
            opacity: 0.6,
          }}
          style={{
            pointerEvents: isDeleting ? "none" : "auto",
          }}
        >
          {isDeleting ? "Deleting..." : "Delete"}
        </Box>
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
                  disabled={isSubmitting || isDeleting}
                >
                  Cancel
                </Button>
              </DialogActionTrigger>
              <Button
                variant="solid"
                colorPalette="red"
                type="submit"
                loading={isSubmitting || isDeleting}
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

function DeleteTaskButton({ taskId }: { taskId: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const queryClient = useQueryClient()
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
          onClick={(e) => e.stopPropagation()}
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

