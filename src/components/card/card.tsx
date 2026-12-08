import { type ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import {
  StyleSheet,
  type UnistylesThemes,
  useUnistyles,
} from "react-native-unistyles";

type AppTheme = UnistylesThemes["light"];

export type CardVariant = "default" | "glass";

/**
 * Faixa lateral esquerda de destaque. `none` (padrão) não desenha faixa; `primary` usa a marca; os
 * demais seguem o status do que o card mostra (`success`, `warning`, `destructive`, `neutral`).
 */
export type CardAccent =
  "none" | "primary" | "success" | "warning" | "destructive" | "neutral";

export interface ICardProps extends ViewProps {
  children: ReactNode;
  /** `glass`: superfície translúcida para uso sobre a `AuroraBackground`. */
  variant?: CardVariant;
  accent?: CardAccent;
}

// Todas passam de 3:1 sobre o card nos dois temas (contraste de elemento gráfico, WCAG 1.4.11).
function accentColor(theme: AppTheme, accent: CardAccent): string | null {
  switch (accent) {
    case "primary":
      return theme.colors.primary;
    case "success":
      return theme.colors.success;
    case "warning":
      return theme.colors.warning;
    case "destructive":
      return theme.colors.destructive;
    case "neutral":
      return theme.colors.textMuted;
    case "none":
      return null;
  }
}

/** Superfície padrão (borda + fundo `card` + raio). Base para cards de conteúdo. */
export function Card({
  children,
  variant = "default",
  accent = "none",
  style,
  ...props
}: ICardProps) {
  const { theme } = useUnistyles();
  styles.useVariants({ variant: variant === "default" ? undefined : variant });
  const color = accentColor(theme, accent);

  return (
    <View
      {...props}
      style={[
        styles.card,
        color
          ? { borderLeftWidth: theme.gap(0.5), borderLeftColor: color }
          : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  card: {
    gap: theme.gap(1),
    padding: theme.gap(2),
    borderRadius: theme.radius.xl,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.card,
    variants: {
      variant: {
        glass: {
          backgroundColor: theme.colors.glassSurface,
          borderColor: theme.colors.glassBorder,
        },
      },
    },
  },
}));
