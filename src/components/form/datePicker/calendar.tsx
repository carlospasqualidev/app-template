import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { StyleSheet, useUnistyles } from "react-native-unistyles";

import { Button } from "@/components/button";
import { Text } from "@/components/text";

import {
  addMonths,
  buildCalendarDays,
  clampDate,
  clampMonth,
  isDateDisabled,
  isSameDay,
  startOfDay,
  startOfMonth,
} from "./utils";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

interface ICalendarProps {
  value: Date | null;
  onSelect: (value: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
}

export function Calendar({
  value,
  onSelect,
  minimumDate,
  maximumDate,
}: ICalendarProps) {
  const { theme } = useUnistyles();
  const [visibleMonth, setVisibleMonth] = useState(() =>
    startOfMonth(clampDate(value ?? new Date(), minimumDate, maximumDate)),
  );

  const canGoBack = !minimumDate || visibleMonth > startOfMonth(minimumDate);
  const canGoForward = !maximumDate || visibleMonth < startOfMonth(maximumDate);

  function navigate(amount: number) {
    setVisibleMonth((month) =>
      clampMonth(addMonths(month, amount), minimumDate, maximumDate),
    );
  }

  const days = useMemo(() => buildCalendarDays(visibleMonth), [visibleMonth]);
  const monthLabel = useMemo(() => {
    const label = new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(
      visibleMonth,
    );
    return `${label.charAt(0).toUpperCase()}${label.slice(1)} ${visibleMonth.getFullYear()}`;
  }, [visibleMonth]);

  return (
    <View style={styles.container}>
      {/* Mês e ano em linha própria, acima das setas: entre os quatro botões,
          o nome do mês quebrava no meio da palavra em tela estreita. */}
      <Text variant="p2" weight="semibold" align="center">
        {monthLabel}
      </Text>

      <View style={styles.nav}>
        <View style={styles.navGroup}>
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Ano anterior"
            disabled={!canGoBack}
            onPress={() => navigate(-12)}
          >
            <ChevronsLeft size={18} color={theme.colors.textMuted} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Mês anterior"
            disabled={!canGoBack}
            onPress={() => navigate(-1)}
          >
            <ChevronLeft size={18} color={theme.colors.textMuted} />
          </Button>
        </View>

        <View style={styles.navGroup}>
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Próximo mês"
            disabled={!canGoForward}
            onPress={() => navigate(1)}
          >
            <ChevronRight size={18} color={theme.colors.textMuted} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel="Próximo ano"
            disabled={!canGoForward}
            onPress={() => navigate(12)}
          >
            <ChevronsRight size={18} color={theme.colors.textMuted} />
          </Button>
        </View>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((label, index) => (
          <View key={`${label}-${index}`} style={styles.cell}>
            <Text variant="p3" color="muted">
              {label}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.grid}>
        {days.map((day) => {
          const disabled = isDateDisabled(day.date, minimumDate, maximumDate);
          const selected = isSameDay(day.date, value);

          return (
            <View key={day.date.toISOString()} style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={`${day.date.getDate()}`}
                // O círculo tem 36; o hitSlop completa o alvo de 44.
                hitSlop={theme.gap(0.5)}
                disabled={disabled}
                onPress={() => onSelect(startOfDay(day.date))}
                style={[
                  styles.day,
                  selected && styles.daySelected,
                  !day.isCurrentMonth && styles.dayOutside,
                  disabled && styles.dayDisabled,
                ]}
              >
                <Text
                  variant="p3"
                  style={selected ? styles.daySelectedText : undefined}
                >
                  {day.date.getDate()}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    gap: theme.gap(1),
  },
  nav: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  navGroup: {
    flexDirection: "row",
  },
  weekRow: {
    flexDirection: "row",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  cell: {
    width: "14.2857%",
    alignItems: "center",
    paddingVertical: theme.gap(0.25),
  },
  day: {
    width: theme.gap(4.5),
    height: theme.gap(4.5),
    borderRadius: theme.radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  daySelected: {
    backgroundColor: theme.colors.brand,
  },
  daySelectedText: {
    color: theme.colors.brandForeground,
  },
  dayOutside: {
    opacity: 0.4,
  },
  dayDisabled: {
    opacity: 0.3,
  },
}));
