import { View } from "react-native";
import { StyleSheet } from "react-native-unistyles";

import { Button } from "@/components/button";
import { toast } from "@/lib/toast";

import { ShowcaseSection } from "./showcaseSection";

const TRIGGERS = [
  { label: "Sucesso", onPress: () => toast.success("Registro salvo.") },
  {
    label: "Erro",
    onPress: () => toast.error("Falha ao salvar. Tente novamente."),
  },
  {
    label: "Info",
    onPress: () =>
      toast.info("Sincronização em andamento.", {
        description: "Isso pode levar alguns segundos.",
      }),
  },
  { label: "Aviso", onPress: () => toast.warning("Conexão instável.") },
];

export function ToastSection() {
  return (
    <ShowcaseSection
      title="Toast"
      description="Notificações via sonner-native, sempre por @/lib/toast."
    >
      <View style={styles.row}>
        {TRIGGERS.map(({ label, onPress }) => (
          <Button key={label} variant="outline" size="sm" onPress={onPress}>
            {label}
          </Button>
        ))}
      </View>
    </ShowcaseSection>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.gap(1),
  },
}));
