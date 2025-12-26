import {
  Button,
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
  Text,
  VStack,
} from "@chakra-ui/react"
import { useEffect, useState } from "react"
import { type UserPublic } from "@/client"
import { DialogActionTrigger } from "./ui/dialog"

interface SuspensionDialogProps {
  isOpen: boolean
  onClose: () => void
}

export const SuspensionDialog = ({ isOpen, onClose }: SuspensionDialogProps) => {
  const [superAdmin, setSuperAdmin] = useState<UserPublic | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (isOpen) {
      // Fetch super admin info directly from API
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:8000"
      fetch(`${apiUrl}/api/v1/users/super-admin`)
        .then((res) => {
          if (res.ok) {
            return res.json()
          }
          throw new Error("Failed to fetch")
        })
        .then((admin: UserPublic) => {
          setSuperAdmin(admin)
          setLoading(false)
        })
        .catch((err) => {
          console.error("Failed to fetch super admin:", err)
          setLoading(false)
        })
    }
  }, [isOpen])

  return (
    <DialogRoot open={isOpen} onOpenChange={(e) => !e.open && onClose()} size="md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Account Suspended</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <VStack gap={4} alignItems="stretch">
            <Text fontSize="lg" fontWeight="semibold">
              You have been suspended.
            </Text>
            <Text>
              Contact the admin: {loading ? (
                <Text as="span" color="gray.500">Loading...</Text>
              ) : superAdmin ? (
                <Text as="span" fontWeight="semibold">{superAdmin.email}</Text>
              ) : (
                <Text as="span" color="gray.500">Unable to load contact information.</Text>
              )}
            </Text>
          </VStack>
        </DialogBody>
        <DialogFooter>
          <DialogActionTrigger asChild>
            <Button variant="solid" onClick={onClose}>
              Close
            </Button>
          </DialogActionTrigger>
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  )
}

