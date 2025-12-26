import { defineRecipe } from "@chakra-ui/react"

export const buttonRecipe = defineRecipe({
  base: {
    fontWeight: "font.weight.semibold",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "999px", // Pill shape
    transition: "all 0.2s ease",
    fontFamily: "font.family.ui",
    fontSize: "font.size.md",
    paddingX: "space.lg",
    paddingY: "space.sm",
    _focusVisible: {
      outline: "2px solid",
      outlineColor: "border.strong",
      outlineOffset: "2px",
    },
  },
  variants: {
    variant: {
      solid: {
        bg: "accent.primary",
        color: "text.inverse",
        _hover: {
          bg: "accent.secondary",
          transform: "translateY(-1px)",
        },
        _active: {
          transform: "translateY(0)",
        },
      },
      outline: {
        border: "1px solid",
        borderColor: "border.subtle",
        bg: "rgba(15,23,42,0.6)",
        color: "text.primary",
        _hover: {
          bg: "bg.surface.high",
          borderColor: "border.strong",
        },
      },
      ghost: {
        bg: "transparent",
        color: "text.primary",
        _hover: {
          bg: "rgba(12,18,40,0.9)",
          color: "accent.primary",
        },
      },
      subtle: {
        bg: "bg.surface.low",
        color: "text.primary",
        _hover: {
          bg: "bg.surface.high",
          color: "accent.primary",
        },
      },
      danger: {
        bg: "accent.danger",
        color: "text.inverse",
        _hover: {
          opacity: 0.9,
        },
      },
    },
    size: {
      xs: {
        fontSize: "font.size.xs",
        paddingX: "space.sm",
        paddingY: "space.xs",
      },
      sm: {
        fontSize: "font.size.sm",
        paddingX: "space.md",
        paddingY: "space.sm",
      },
      md: {
        fontSize: "font.size.md",
        paddingX: "space.lg",
        paddingY: "space.sm",
      },
      lg: {
        fontSize: "font.size.lg",
        paddingX: "space.xl",
        paddingY: "space.md",
      },
    },
  },
  defaultVariants: {
    variant: "solid",
    size: "md",
  },
})
