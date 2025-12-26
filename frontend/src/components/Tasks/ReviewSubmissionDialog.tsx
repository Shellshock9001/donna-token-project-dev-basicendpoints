import { Button, ButtonGroup, Text, Textarea, VStack } from "@chakra-ui/react"
import React, { useState } from "react"
import { useForm } from "react-hook-form"

import type { TaskParticipantPublic, TaskPublic } from "@/client"
import {
  DialogActionTrigger,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field } from "@/components/ui/field"

interface ReviewSubmissionDialogProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  mode: "confirm" | "reject"
  participant: TaskParticipantPublic
  task: TaskPublic
  onSubmit: (reviewNotes?: string) => Promise<void>
  rewardAmount?: number
  participantName?: string
}

export function ReviewSubmissionDialog({
  isOpen,
  onOpenChange,
  mode,
  participant,
  task,
  onSubmit,
  rewardAmount,
  participantName = "Participant",
}: ReviewSubmissionDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<{ review_notes: string }>({
    defaultValues: {
      review_notes: mode === "reject" ? "Please provide more detail and resubmit." : "",
    },
  })

  // Reset form when dialog opens/closes or mode changes
  React.useEffect(() => {
    if (isOpen) {
      reset({
        review_notes: mode === "reject" ? "Please provide more detail and resubmit." : "",
      })
    }
  }, [isOpen, mode, reset])

  const handleFormSubmit = async (data: { review_notes: string }) => {
    setIsSubmitting(true)
    try {
      await onSubmit(data.review_notes || undefined)
      reset()
      onOpenChange(false)
    } catch (error) {
      // Error handling is done by the parent component
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = () => {
    reset()
    onOpenChange(false)
  }

  return (
    <DialogRoot open={isOpen} onOpenChange={({ open }) => onOpenChange(open)} size={{ base: "sm", md: "md" }}>
      <DialogContent>
        <form onSubmit={handleSubmit(handleFormSubmit)}>
          <DialogHeader>
            <DialogTitle>
              {mode === "confirm" ? "Confirm & Award Submission" : "Reject Submission"}
            </DialogTitle>
          </DialogHeader>
          <DialogBody>
            <VStack gap="space.md" align="stretch">
              {/* Context Summary */}
              <Text fontSize="font.size.sm" color="text.muted" lineHeight="1.6">
                {mode === "confirm" ? (
                  <>
                    You are confirming <Text as="span" fontWeight="font.weight.semibold" color="text.primary">{participantName}</Text>'s completion of{" "}
                    <Text as="span" fontWeight="font.weight.semibold" color="text.primary">"{task.title}"</Text>
                    {rewardAmount !== undefined && ` for ${rewardAmount} tokens`}.
                  </>
                ) : (
                  <>
                    You are rejecting <Text as="span" fontWeight="font.weight.semibold" color="text.primary">{participantName}</Text>'s submission for{" "}
                    <Text as="span" fontWeight="font.weight.semibold" color="text.primary">"{task.title}"</Text>.
                  </>
                )}
              </Text>

              {participant.submitted_at && (
                <Text fontSize="font.size.xs" color="text.muted">
                  Submitted: {new Date(participant.submitted_at).toLocaleString()}
                </Text>
              )}

              {/* Submission Notes Preview */}
              {participant.submission_notes && (
                <Field>
                  <Text fontSize="font.size.xs" color="text.muted" mb="space.xs" fontWeight="font.weight.medium">
                    Submission Notes:
                  </Text>
                  <Text
                    fontSize="font.size.sm"
                    color="text.primary"
                    p="space.sm"
                    bg="bg.surface.low"
                    borderRadius="radius.sm"
                    border="1px solid"
                    borderColor="border.subtle"
                    maxH="100px"
                    overflowY="auto"
                  >
                    {participant.submission_notes}
                  </Text>
                </Field>
              )}

              {/* Review Notes Input */}
              <Field invalid={!!errors.review_notes} errorText={errors.review_notes?.message}>
                <Text fontSize="font.size.sm" color="text.muted" mb="space.xs">
                  Review notes {mode === "reject" && "(recommended)"}
                </Text>
                <Textarea
                  {...register("review_notes", {
                    maxLength: {
                      value: 2000,
                      message: "Notes must be less than 2000 characters",
                    },
                  })}
                  placeholder={
                    mode === "confirm"
                      ? "Optional notes about the confirmation..."
                      : "Explain what needs to be improved or corrected..."
                  }
                  rows={4}
                  resize="vertical"
                />
                {mode === "reject" && (
                  <Text fontSize="font.size.xs" color="text.muted" mt="space.xs">
                    Providing feedback helps the participant understand what to improve.
                  </Text>
                )}
              </Field>
            </VStack>
          </DialogBody>
          <DialogFooter>
            <ButtonGroup>
              <DialogActionTrigger asChild>
                <Button variant="subtle" colorPalette="gray" disabled={isSubmitting} onClick={handleCancel}>
                  Cancel
                </Button>
              </DialogActionTrigger>
              <Button
                variant="solid"
                colorPalette={mode === "confirm" ? "green" : "red"}
                type="submit"
                loading={isSubmitting}
              >
                {mode === "confirm" ? "Confirm & Award" : "Reject Submission"}
              </Button>
            </ButtonGroup>
          </DialogFooter>
        </form>
      </DialogContent>
    </DialogRoot>
  )
}

