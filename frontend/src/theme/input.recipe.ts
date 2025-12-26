import { defineRecipe } from "@chakra-ui/react"

export const inputRecipe = defineRecipe({
  base: {
    borderRadius: "radius.md",
    border: "1px solid",
    borderColor: "border.subtle",
    bg: "rgba(5,8,22,0.8)",
    color: "text.primary",
    fontSize: "font.size.md",
    fontFamily: "font.family.ui",
    paddingX: "space.md",
    paddingY: "space.sm",
    transition: "all 0.2s ease",
    _placeholder: {
      color: "text.muted",
    },
    _focus: {
      borderColor: "border.strong",
      boxShadow: "0 0 0 1px rgba(47,129,255,0.6)",
      outline: "none",
    },
    _hover: {
      borderColor: "border.strong",
    },
    _disabled: {
      opacity: 0.5,
      cursor: "not-allowed",
    },
  },
  variants: {
    size: {
      sm: {
        fontSize: "font.size.sm",
        paddingX: "space.sm",
        paddingY: "space.xs",
        borderRadius: "radius.sm",
      },
      md: {
        fontSize: "font.size.md",
        paddingX: "space.md",
        paddingY: "space.sm",
        borderRadius: "radius.md",
      },
      lg: {
        fontSize: "font.size.lg",
        paddingX: "space.lg",
        paddingY: "space.md",
        borderRadius: "radius.md",
      },
    },
  },
  defaultVariants: {
    size: "md",
  },
})
