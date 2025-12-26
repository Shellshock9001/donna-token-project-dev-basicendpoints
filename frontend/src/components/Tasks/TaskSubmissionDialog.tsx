import { Button, ButtonGroup, Input, Text, Textarea, VStack } from "@chakra-ui/react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useForm } from "react-hook-form"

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
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

interface TaskSubmissionDialogProps {
  taskId: number
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

interface SubmissionForm {
  submission_notes: string
  submission_url?: string
  completion_file?: FileList
}

export function TaskSubmissionDialog({ taskId, isOpen, onOpenChange, onSuccess }: TaskSubmissionDialogProps) {
  const queryClient = useQueryClient()
  const { showSuccessToast } = useCustomToast()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<SubmissionForm>({
    defaultValues: {
      submission_notes: "",
      submission_url: "",
    },
  })

  const submitMutation = useMutation({
    mutationFn: async (data: SubmissionForm) => {
      // Build FormData for multipart request
      const formData = new FormData()
      formData.append("submission_notes", data.submission_notes)
      if (data.submission_url) {
        formData.append("submission_url", data.submission_url)
      }
      if (selectedFile) {
        formData.append("completion_file", selectedFile)
      }

      // Use fetch directly since the generated client might not have this endpoint yet
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/v1/task/${taskId}/submit`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("access_token")}`,
          // Don't set Content-Type header - browser will set it with boundary for multipart
        },
        body: formData,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: "Failed to submit task" }))
        throw new Error(errorData.detail || "Failed to submit task")
      }

      return response.json()
    },
    onSuccess: () => {
      showSuccessToast("Task submitted successfully!")
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      queryClient.invalidateQueries({ queryKey: ["task", taskId] })
      reset()
      setSelectedFile(null)
      onOpenChange(false)
      onSuccess?.()
    },
    onError: (err) => {
      handleError(err as any)
      setIsSubmitting(false)
    },
  })

  const onSubmit = async (data: SubmissionForm) => {
    setIsSubmitting(true)
    submitMutation.mutate(data)
  }

  return (
    <DialogRoot 
      open={isOpen} 
      onOpenChange={({ open }) => onOpenChange(open)} 
      size={{ base: "sm", md: "md" }}
    >
      <DialogContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogHeader>
            <DialogTitle>Submit Task Completion</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <VStack gap="space.md" align="stretch">
              <Field invalid={!!errors.submission_notes} errorText={errors.submission_notes?.message} required>
                <Text fontSize="font.size.sm" color="text.muted" mb="space.xs">
                  Describe what you did <Text as="span" color="accent.danger">*</Text>
                </Text>
                <Textarea
                  {...register("submission_notes", {
                    required: "Please describe what you did to complete this task",
                    maxLength: {
                      value: 2000,
                      message: "Description must be less than 2000 characters",
                    },
                  })}
                  placeholder="Describe the work you completed, what you delivered, and any key accomplishments..."
                  rows={6}
                  resize="vertical"
                />
              </Field>

              <Field invalid={!!errors.submission_url} errorText={errors.submission_url?.message}>
                <Text fontSize="font.size.sm" color="text.muted" mb="space.xs">
                  Link to proof (optional)
                </Text>
                <Input
                  {...register("submission_url", {
                    maxLength: {
                      value: 500,
                      message: "URL must be less than 500 characters",
                    },
                    pattern: {
                      value: /^https?:\/\/.+/,
                      message: "Please enter a valid URL (starting with http:// or https://)",
                    },
                  })}
                  placeholder="https://github.com/user/repo or https://docs.example.com"
                  type="url"
                />
                <Text fontSize="font.size.xs" color="text.muted" mt="space.xs">
                  Link to repository, documentation, dashboard, or other proof of completion
                </Text>
              </Field>

              <Field>
                <Text fontSize="font.size.sm" color="text.muted" mb="space.xs">
                  Completion proof file (optional)
                </Text>
                <Input
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,.txt"
                  onChange={(e) => {
                    e.stopPropagation()
                    const file = e.target.files?.[0] || null
                    setSelectedFile(file)
                  }}
                  onClick={(e) => {
                    e.stopPropagation()
                  }}
                />
                {selectedFile && (
                  <Text fontSize="font.size.xs" color="accent.primary" mt="space.xs">
                    Selected: {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                  </Text>
                )}
                {!selectedFile && (
                  <Text fontSize="font.size.xs" color="text.muted" mt="space.xs">
                    Upload image, PDF, or document (max 10MB)
                  </Text>
                )}
              </Field>
            </VStack>
          </DialogBody>
          <DialogFooter>
            <ButtonGroup>
              <DialogActionTrigger asChild>
                <Button variant="subtle" colorPalette="gray" disabled={isSubmitting}>
                  Cancel
                </Button>
              </DialogActionTrigger>
              <Button variant="solid" type="submit" loading={isSubmitting}>
                Submit Completion
              </Button>
            </ButtonGroup>
          </DialogFooter>
        </form>
      </DialogContent>
    </DialogRoot>
  )
}

