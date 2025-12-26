import { createSystem, defaultConfig } from "@chakra-ui/react"
import { buttonRecipe } from "./theme/button.recipe"
import { cardRecipe } from "./theme/card.recipe"
import { inputRecipe } from "./theme/input.recipe"

export const system = createSystem(defaultConfig, {
  globalCss: {
    html: {
      fontSize: "16px",
    },
    body: {
      fontSize: "font.size.md",
      margin: 0,
      padding: 0,
      fontFamily: "font.family.ui",
      backgroundColor: "bg.page",
      color: "text.primary",
    },
    ".main-link": {
      color: "accent.primary",
      fontWeight: "font.weight.semibold",
    },
  },
  theme: {
    tokens: {
      colors: {
        // Background tokens
        "bg.page": { value: "#050816" },
        "bg.surface.low": { value: "#0A1024" },
        "bg.surface.high": { value: "#101733" },
        
        // Border tokens
        "border.subtle": { value: "#1C2442" },
        "border.strong": { value: "#2F81FF" },
        
        // Text tokens
        "text.primary": { value: "#E4ECFF" },
        "text.muted": { value: "#8B93B5" },
        "text.inverse": { value: "#050816" },
        
        // Accent tokens
        "accent.primary": { value: "#2F81FF" },
        "accent.secondary": { value: "#7A4DFF" },
        "accent.highlight.from": { value: "#2F81FF" },
        "accent.highlight.to": { value: "#7A4DFF" },
        "accent.danger": { value: "#FF4B5C" },
        "accent.success": { value: "#3DD68C" },
        "accent.warning": { value: "#FFC857" },
        
        // Legacy support - map to new tokens
        ui: {
          main: { value: "#2F81FF" }, // Maps to accent.primary
        },
      },
      radii: {
        "radius.sm": { value: "6px" },
        "radius.md": { value: "10px" },
        "radius.lg": { value: "16px" },
        "radius.xl": { value: "24px" },
      },
      shadows: {
        "shadow.soft": { value: "0 18px 40px rgba(0,0,0,0.35)" },
        "shadow.glass": { value: "0 18px 40px rgba(0,0,0,0.45)" },
        "shadow.pop": { value: "0 18px 40px rgba(0,0,0,0.45)" },
      },
      spacing: {
        "space.xs": { value: "4px" },
        "space.sm": { value: "8px" },
        "space.md": { value: "12px" },
        "space.lg": { value: "16px" },
        "space.xl": { value: "24px" },
        "space.2xl": { value: "32px" },
      },
      fontSizes: {
        "font.size.xs": { value: "11px" },
        "font.size.sm": { value: "13px" },
        "font.size.md": { value: "14px" },
        "font.size.lg": { value: "18px" },
        "font.size.xl": { value: "24px" },
        "font.size.2xl": { value: "32px" },
      },
      fontWeights: {
        "font.weight.regular": { value: "400" },
        "font.weight.medium": { value: "500" },
        "font.weight.semibold": { value: "600" },
      },
      fonts: {
        "font.family.ui": { value: "system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif" },
        "font.family.code": { value: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace' },
      },
    },
    semanticTokens: {
      colors: {
        // Glass blur effects
        "glass.blur.sm": { value: "6px" },
        "glass.blur.md": { value: "14px" },
      },
    },
    recipes: {
      button: buttonRecipe,
      card: cardRecipe,
      input: inputRecipe,
    },
  },
})
