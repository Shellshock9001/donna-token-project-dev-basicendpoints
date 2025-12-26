import { Box, Flex, Icon, Text } from "@chakra-ui/react"
import { useQueryClient } from "@tanstack/react-query"
import { Link as RouterLink, useMatchRoute } from "@tanstack/react-router"
import { FiBriefcase, FiHome, FiSettings, FiUsers, FiDollarSign, FiInbox } from "react-icons/fi"
import type { IconType } from "react-icons/lib"

import type { UserPublic } from "@/client"

const items = [
  { icon: FiHome, title: "Dashboard", path: "/" },
  { icon: FiBriefcase, title: "Items", path: "/items" },
  { icon: FiSettings, title: "User Settings", path: "/settings" },
]

interface SidebarItemsProps {
  onClose?: () => void
}

interface Item {
  icon: IconType
  title: string
  path: string
}

const SidebarItems = ({ onClose }: SidebarItemsProps) => {
  const queryClient = useQueryClient()
  const currentUser = queryClient.getQueryData<UserPublic>(["currentUser"])
  const matchRoute = useMatchRoute()

  // Check if user is admin (ADMIN or SUPER_ADMIN role, or is_superuser flag)
  const userRole = (currentUser as any)?.role || (currentUser?.is_superuser ? "SUPER_ADMIN" : "USER")
  const isAdmin = currentUser?.is_superuser || 
    userRole === "ADMIN" || 
    userRole === "SUPER_ADMIN" || 
    userRole === "OWNER" // Legacy role
  
  // Check if user is manager or above (can review submissions)
  const isManager = isAdmin ||
    userRole === "MANAGER" ||
    userRole === "TEAM_MANAGER"
  
  const adminItems: Item[] = isAdmin
    ? [{ icon: FiUsers, title: "Admin", path: "/admin" }, { icon: FiDollarSign, title: "Ledger", path: "/ledger" }]
    : []
  
  const managerItems: Item[] = isManager
    ? [{ icon: FiInbox, title: "Submissions", path: "/submissions" }]
    : []
  
  const finalItems: Item[] = [...items, ...managerItems, ...adminItems]

  const listItems = finalItems.map(({ icon, title, path }) => {
    const isActive = matchRoute({ to: path })
    
    return (
      <RouterLink key={title} to={path} onClick={onClose}>
        <Flex
          gap={4}
          px="space.md"
          py="space.sm"
          borderRadius="radius.md"
          bg={isActive ? "rgba(47,129,255,0.16)" : "transparent"}
          color={isActive ? "accent.primary" : "text.muted"}
          border={isActive ? "1px solid" : "none"}
          borderColor={isActive ? "border.strong" : "transparent"}
          _hover={{
            bg: isActive ? "rgba(47,129,255,0.16)" : "rgba(12,18,40,0.9)",
            color: isActive ? "accent.primary" : "text.primary",
          }}
          alignItems="center"
          fontSize="font.size.sm"
          fontWeight={isActive ? "font.weight.semibold" : "font.weight.regular"}
          transition="all 0.2s ease"
        >
          <Icon as={icon} alignSelf="center" />
          <Text ml={2}>{title}</Text>
        </Flex>
      </RouterLink>
    )
  })

  return (
    <>
      <Text 
        fontSize="font.size.xs" 
        px={4} 
        py={2} 
        fontWeight="font.weight.semibold"
        color="text.muted"
        textTransform="uppercase"
        letterSpacing="0.05em"
      >
        Menu
      </Text>
      <Box>{listItems}</Box>
    </>
  )
}

export default SidebarItems
