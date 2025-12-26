import { Button, Field, Input, Textarea as ChakraTextarea } from "@chakra-ui/react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Controller, useForm } from "react-hook-form"

import { TaskService, type TaskCreateRequest } from "@/client"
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

interface CreateTaskDialogProps {
  children?: React.ReactNode
}

function CreateTaskDialog({ children }: CreateTaskDialogProps) {
  const [isOpen, setIsOpen] = useState(false)
  const queryClient = useQueryClient()
  const { showSuccessToast } = useCustomToast()

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<TaskCreateRequest>({
    defaultValues: {
      title: "",
      description: "",
      required_skills: "",
      difficulty: "EASY",
      reward_total_tokens: 0,
      openings: 1,
      status: "TO_START",
      deadline: null,
    },
  })

  const mutation = useMutation({
    mutationFn: async (data: TaskCreateRequest) => {
      return await TaskService.createTask({ requestBody: data })
    },
    onSuccess: () => {
      showSuccessToast("Task created successfully!")
      queryClient.invalidateQueries({ queryKey: ["tasks"] })
      reset()
      setIsOpen(false)
    },
    onError: (err) => {
      handleError(err as any)
    },
  })

  const onSubmit = async (data: TaskCreateRequest) => {
    mutation.mutate(data)
  }

  return (
    <DialogRoot
      size={{ base: "xs", md: "lg" }}
      placement="center"
      open={isOpen}
      onOpenChange={({ open }) => setIsOpen(open)}
    >
      <DialogTrigger asChild>
        {children || (
          <Button variant="solid" size="md">
            Create Task
          </Button>
        )}
      </DialogTrigger>

      <DialogContent>
        <form onSubmit={handleSubmit(onSubmit)}>
          <DialogCloseTrigger />
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
          </DialogHeader>

          <DialogBody>
            <Field.Root invalid={!!errors.title} mb="space.md">
              <Field.Label>Title *</Field.Label>
              <Input
                {...register("title", { required: "Title is required", maxLength: 255 })}
                placeholder="Enter task title"
              />
              <Field.ErrorText>{errors.title?.message}</Field.ErrorText>
            </Field.Root>

            <Field.Root invalid={!!errors.description} mb="space.md">
              <Field.Label>Description</Field.Label>
              <ChakraTextarea
                {...register("description")}
                placeholder="Enter task description"
                rows={4}
              />
              <Field.ErrorText>{errors.description?.message}</Field.ErrorText>
            </Field.Root>

            <Field.Root invalid={!!errors.required_skills} mb="space.md">
              <Field.Label>Required Skills</Field.Label>
              <Input
                {...register("required_skills")}
                placeholder="e.g., Python, React, SQL"
              />
              <Field.ErrorText>{errors.required_skills?.message}</Field.ErrorText>
            </Field.Root>

            <Field.Root invalid={!!errors.difficulty} mb="space.md">
              <Field.Label>Difficulty</Field.Label>
              <Controller
                control={control}
                name="difficulty"
                render={({ field }) => (
                  <select
                    {...field}
                    value={field.value || "EASY"}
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
                    <option value="EASY" style={{ backgroundColor: "#0A1024", color: "#E4ECFF" }}>Easy</option>
                    <option value="MEDIUM" style={{ backgroundColor: "#0A1024", color: "#E4ECFF" }}>Medium</option>
                    <option value="HARD" style={{ backgroundColor: "#0A1024", color: "#E4ECFF" }}>Hard</option>
                  </select>
                )}
              />
              <Field.ErrorText>{errors.difficulty?.message}</Field.ErrorText>
            </Field.Root>

            <Field.Root invalid={!!errors.reward_total_tokens} mb="space.md">
              <Field.Label>Reward (Tokens) *</Field.Label>
              <Input
                type="number"
                {...register("reward_total_tokens", {
                  required: "Reward is required",
                  min: { value: 1, message: "Reward must be at least 1" },
                  valueAsNumber: true,
                })}
                placeholder="Enter reward amount"
              />
              <Field.ErrorText>{errors.reward_total_tokens?.message}</Field.ErrorText>
            </Field.Root>

            <Field.Root invalid={!!errors.openings} mb="space.md">
              <Field.Label>Openings *</Field.Label>
              <Input
                type="number"
                {...register("openings", {
                  required: "Openings is required",
                  min: { value: 1, message: "Openings must be at least 1" },
                  valueAsNumber: true,
                })}
                placeholder="Enter number of openings"
              />
              <Field.ErrorText>{errors.openings?.message}</Field.ErrorText>
            </Field.Root>

            <Field.Root invalid={!!errors.deadline} mb="space.md">
              <Field.Label>Deadline</Field.Label>
              <Input
                type="datetime-local"
                {...register("deadline", {
                  setValueAs: (value) => (value ? new Date(value).toISOString() : null),
                })}
              />
              <Field.ErrorText>{errors.deadline?.message}</Field.ErrorText>
            </Field.Root>
          </DialogBody>

          <DialogFooter gap={2}>
            <DialogActionTrigger asChild>
              <Button variant="subtle" colorPalette="gray" disabled={isSubmitting}>
                Cancel
              </Button>
            </DialogActionTrigger>
            <Button variant="solid" type="submit" loading={isSubmitting}>
              Create Task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </DialogRoot>
  )
}

export default CreateTaskDialog

