import { View } from "react-native";
import { StyleSheet } from "react-native-unistyles";

import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/badge";
import { Card, type CardAccent } from "@/components/card";
import { Text } from "@/components/text";

import { ShowcaseSection } from "./showcaseSection";

const CARD_ACCENTS: { accent: CardAccent; label: string }[] = [
  { accent: "primary", label: "Destaque" },
  { accent: "success", label: "Em dia" },
  { accent: "warning", label: "Parcial" },
  { accent: "destructive", label: "Em atraso" },
  { accent: "neutral", label: "Encerrado" },
];

export function DataDisplaySection() {
  return (
    <ShowcaseSection
      title="Badge, Avatar e Card"
      description="Rótulos de status, avatares com fallback de iniciais e a faixa lateral do card."
    >
      <View style={styles.row}>
        <Badge>Padrão</Badge>
        <Badge variant="secondary">Secundário</Badge>
        <Badge variant="success">Ativo</Badge>
        <Badge variant="warning">Pendente</Badge>
        <Badge variant="destructive">Erro</Badge>
        <Badge variant="outline">Contorno</Badge>
      </View>
      <View style={styles.row}>
        <Avatar
          name="Maria Silva"
          uri="https://i.pravatar.cc/150?img=5"
          size={48}
        />
        <Avatar name="João Pereira" size={48} />
        <Avatar name="Ana" size={48} />
      </View>
      <View style={styles.surface}>
        <Card>
          <Text>Sem faixa</Text>
        </Card>
        {CARD_ACCENTS.map(({ accent, label }) => (
          <Card key={accent} accent={accent}>
            <Text>{label}</Text>
          </Card>
        ))}
      </View>
    </ShowcaseSection>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: theme.gap(1),
  },
  surface: {
    gap: theme.gap(1),
    padding: theme.gap(1.5),
    borderRadius: theme.radius.xl,
    backgroundColor: theme.colors.surface,
  },
}));
