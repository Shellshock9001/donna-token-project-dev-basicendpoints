import { Box, Container, Flex, Heading, Icon, Table, Text, VStack } from "@chakra-ui/react"
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useState, useEffect } from "react"
import { z } from "zod"
import { FiExternalLink, FiFile } from "react-icons/fi"

import { Button } from "@/components/ui/button"
import { ReviewSubmissionDialog } from "@/components/Tasks/ReviewSubmissionDialog"
import useCustomToast from "@/hooks/useCustomToast"
import type { TaskPublic, TaskParticipantPublic, TaskPublicWithParticipants } from "@/client"
import {
  PaginationItems,
  PaginationNextTrigger,
  PaginationPrevTrigger,
  PaginationRoot,
} from "@/components/ui/pagination.tsx"

const submissionsSearchSchema = z.object({
  page: z.number().catch(1),
  task_id: z.number().optional(),
  participant_id: z.number().optional(),
})

const PER_PAGE = 25

interface PendingSubmission {
  task_id: number
  task_title: string
  participant_id: number
  participant_user_id: string
  participant_name: string | null
  participant_email: string | null
  submitted_at: string
  submission_notes: string | null
  submission_notes_truncated: string | null
  submission_url: string | null
  has_file: boolean
  reward_tokens: number
}

interface PendingSubmissionsResponse {
  data: PendingSubmission[]
  count: number
}

function getPendingSubmissionsQueryOptions(params: {
  page: number
  task_id?: number
  participant_id?: number
}) {
  return {
    queryFn: async (): Promise<PendingSubmissionsResponse> => {
      const queryParams = new URLSearchParams()
      queryParams.set("limit", String(PER_PAGE))
      queryParams.set("offset", String((params.page - 1) * PER_PAGE))
      if (params.task_id) queryParams.set("task_id", String(params.task_id))
      if (params.participant_id) queryParams.set("participant_id", String(params.participant_id))

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/v1/task-submissions/pending?${queryParams.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
        }
      )
      if (!response.ok) throw new Error("Failed to fetch pending submissions")
      return response.json()
    },
    queryKey: ["pending-submissions", params],
  }
}

export const Route = createFileRoute("/_layout/submissions" as any)({
  component: Submissions,
  validateSearch: (search: Record<string, unknown>) => submissionsSearchSchema.parse(search),
})

function Submissions() {
  const navigate = useNavigate({ from: Route.fullPath as any })
  const searchParams = Route.useSearch() as { page?: number; task_id?: number; participant_id?: number }
  const page = searchParams.page ?? 1
  const task_id = searchParams.task_id
  const participant_id = searchParams.participant_id
  const queryClient = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const [reviewDialog, setReviewDialog] = useState<{
    open: boolean
    mode: "confirm" | "reject"
    submission: PendingSubmission | null
    task: TaskPublic | null
    participant: TaskParticipantPublic | null
  }>({
    open: false,
    mode: "confirm",
    submission: null,
    task: null,
    participant: null,
  })

  const { data, isLoading } = useQuery(
    getPendingSubmissionsQueryOptions({
      page,
      task_id,
      participant_id,
    })
  )

  // Fetch task and participant details when participant_id is in URL (for deep linking)
  const { data: taskDetail } = useQuery({
    queryFn: async () => {
      if (!participant_id || !data?.data) return null
      const submission = data.data.find((s) => s.participant_id === participant_id)
      if (!submission) return null

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/api/v1/task/${submission.task_id}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          },
        }
      )
      if (!response.ok) return null
      return response.json()
    },
    queryKey: ["task-detail-for-submission", participant_id, data?.data],
    enabled: !!participant_id && !!data?.data,
  })

  // Auto-open review dialog when participant_id is in URL
  useEffect(() => {
    if (participant_id && data?.data && taskDetail) {
      const submission = data.data.find((s) => s.participant_id === participant_id)
      if (submission) {
        const participant = taskDetail.participants?.find(
          (p: TaskParticipantPublic) => p.id === participant_id
        )
        if (participant) {
          setReviewDialog({
            open: true,
            mode: "confirm",
            submission,
            task: taskDetail,
            participant,
          })
        }
      }
    }
  }, [participant_id, data, taskDetail])

  // Review mutation
  const reviewMutation = useMutation({
    mutationFn: async ({
      submission,
      action,
      reviewNotes,
      rewardAmount,
    }: {
      submission: PendingSubmission
      action: "confirm" | "reject"
      reviewNotes?: string
      rewardAmount?: number
    }) => {
      const endpoint =
        action === "confirm"
          ? `${import.meta.env.VITE_API_URL}/api/v1/task/${submission.task_id}/participants/${submission.participant_user_id}/confirm`
          : `${import.meta.env.VITE_API_URL}/api/v1/task/${submission.task_id}/participants/${submission.participant_user_id}/reject`

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          review_notes: reviewNotes || undefined,
          reward_tokens_awarded: action === "confirm" ? (rewardAmount || submission.reward_tokens) : undefined,
        }),
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.detail || `Failed to ${action} submission`)
      }
      return response.json()
    },
    onSuccess: (_, variables) => {
      showSuccessToast(
        `Submission ${variables.action === "confirm" ? "confirmed" : "rejected"} successfully`
      )
      queryClient.invalidateQueries({ queryKey: ["pending-submissions"] })
      queryClient.invalidateQueries({ queryKey: ["task"] })
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["ledger"] })
      setReviewDialog({ ...reviewDialog, open: false })
    },
    onError: (err: unknown) => {
      if (err instanceof Error) {
        showErrorToast(err.message || "Failed to review submission")
      } else {
        showErrorToast("Failed to review submission")
      }
    },
  })

  const handleReviewSubmit = async (reviewNotes?: string) => {
    if (!reviewDialog.submission) return

    const rewardAmount =
      reviewDialog.mode === "confirm" ? reviewDialog.submission.reward_tokens : undefined

    try {
      await reviewMutation.mutateAsync({
        submission: reviewDialog.submission,
        action: reviewDialog.mode,
        reviewNotes,
        rewardAmount,
      })
    } catch (error) {
      // Error is handled by mutation's onError
    }
  }

  const handleReviewClick = (submission: PendingSubmission) => {
    // Fetch task detail to get full participant info
    fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/${submission.task_id}`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("access_token")}`,
      },
    })
      .then((res) => res.json())
      .then((taskDetail: TaskPublicWithParticipants) => {
        const participant = taskDetail.participants?.find(
          (p: TaskParticipantPublic) => p.id === submission.participant_id
        )
        if (participant) {
          setReviewDialog({
            open: true,
            mode: "confirm",
            submission,
            task: taskDetail,
            participant,
          })
        }
      })
      .catch(() => {
        showErrorToast("Failed to load submission details")
      })
  }

  const handleTaskClick = (taskId: number) => {
    navigate({
      to: "/items/$taskId" as any,
      params: { taskId: String(taskId) } as any,
    })
  }

  const submissions = data?.data ?? []
  const count = data?.count ?? 0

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
        Submissions Inbox
      </Heading>

      {isLoading ? (
        <Text color="text.muted">Loading submissions...</Text>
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
                    Task
                  </Table.ColumnHeader>
                  <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                    Participant
                  </Table.ColumnHeader>
                  <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                    Submitted
                  </Table.ColumnHeader>
                  <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                    Reward
                  </Table.ColumnHeader>
                  <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                    Proof
                  </Table.ColumnHeader>
                  <Table.ColumnHeader color="text.primary" fontWeight="font.weight.semibold" fontSize="font.size.sm">
                    Actions
                  </Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {submissions.length === 0 ? (
                  <Table.Row>
                    <Table.Cell colSpan={6} textAlign="center" color="text.muted" py="space.xl">
                      No pending submissions
                    </Table.Cell>
                  </Table.Row>
                ) : (
                  submissions.map((submission) => (
                    <Table.Row
                      key={submission.participant_id}
                      borderBottom="1px solid"
                      borderColor="border.subtle"
                      _hover={{
                        bg: "bg.surface.high",
                      }}
                      transition="background 0.2s ease"
                      id={participant_id === submission.participant_id ? "highlighted-row" : undefined}
                      style={
                        participant_id === submission.participant_id
                          ? { backgroundColor: "var(--chakra-colors-bg-surface-high)" }
                          : {}
                      }
                    >
                      <Table.Cell>
                        <Text
                          fontSize="font.size.sm"
                          fontWeight="font.weight.medium"
                          color="accent.primary"
                          cursor="pointer"
                          onClick={() => handleTaskClick(submission.task_id)}
                          _hover={{ textDecoration: "underline" }}
                        >
                          {submission.task_title}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        <VStack align="start" gap="space.xs">
                          <Text fontSize="font.size.sm" fontWeight="font.weight.medium">
                            {submission.participant_name || "Unknown"}
                          </Text>
                          <Text fontSize="font.size.xs" color="text.muted">
                            {submission.participant_email || ""}
                          </Text>
                        </VStack>
                      </Table.Cell>
                      <Table.Cell color="text.muted" fontSize="font.size.sm">
                        {new Date(submission.submitted_at).toLocaleString()}
                      </Table.Cell>
                      <Table.Cell color="accent.success" fontWeight="font.weight.semibold">
                        {submission.reward_tokens} tokens
                      </Table.Cell>
                      <Table.Cell>
                        <Flex gap="space.xs" align="center">
                          {submission.submission_url && (
                            <Icon as={FiExternalLink} color="accent.primary" />
                          )}
                          {submission.has_file && <Icon as={FiFile} color="text.muted" />}
                          {!submission.submission_url && !submission.has_file && (
                            <Text fontSize="font.size.xs" color="text.muted">
                              —
                            </Text>
                          )}
                        </Flex>
                      </Table.Cell>
                      <Table.Cell>
                        <Button
                          variant="solid"
                          size="sm"
                          onClick={() => handleReviewClick(submission)}
                          disabled={reviewMutation.isPending}
                        >
                          Review
                        </Button>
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
                onPageChange={({ page }) => {
                  navigate({
                    search: (prev: any) => ({ ...prev, page }),
                  } as any)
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

      {/* Review Dialog */}
      {reviewDialog.submission && reviewDialog.task && reviewDialog.participant && (
        <ReviewSubmissionDialog
          isOpen={reviewDialog.open}
          onOpenChange={(open) => setReviewDialog({ ...reviewDialog, open })}
          mode={reviewDialog.mode}
          participant={reviewDialog.participant}
          task={reviewDialog.task}
          rewardAmount={reviewDialog.submission.reward_tokens}
          participantName={reviewDialog.submission.participant_name || "Participant"}
          onSubmit={handleReviewSubmit}
        />
      )}
    </Container>
  )
}

