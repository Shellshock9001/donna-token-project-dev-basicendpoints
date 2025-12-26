import { defineRecipe } from "@chakra-ui/react"

export const cardRecipe = defineRecipe({
  base: {
    bg: "bg.surface.low",
    borderRadius: "radius.lg",
    border: "1px solid",
    borderColor: "border.subtle",
    padding: "space.lg",
    transition: "all 0.2s ease",
  },
  variants: {
    elevated: {
      true: {
        bg: "bg.surface.high",
      },
    },
    hero: {
      true: {
        borderRadius: "radius.xl",
        position: "relative",
        borderColor: "border.subtle",
      },
    },
    size: {
      sm: {
        padding: "space.md",
        borderRadius: "radius.md",
      },
      md: {
        padding: "space.lg",
        borderRadius: "radius.lg",
      },
      lg: {
        padding: "space.xl",
        borderRadius: "radius.xl",
      },
    },
  },
  defaultVariants: {
    size: "md",
  },
})
