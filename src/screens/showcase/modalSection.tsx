import { useState } from "react";
import { StyleSheet } from "react-native-unistyles";

import { Button } from "@/components/button";
import { Modal } from "@/components/modal";
import { Text } from "@/components/text";

import { ShowcaseSection } from "./showcaseSection";

export function ModalSection() {
  const [visible, setVisible] = useState(false);

  return (
    <ShowcaseSection
      title="Modal"
      description="Bottom sheet com overlay, animação, safe area e teclado."
    >
      <Button
        variant="outline"
        size="sm"
        onPress={() => setVisible(true)}
        style={styles.trigger}
      >
        Abrir modal
      </Button>

      <Modal
        visible={visible}
        onClose={() => setVisible(false)}
        title="Exemplo de modal"
      >
        <Text variant="p2">
          Conteúdo do modal. Toque fora, no X ou use o botão voltar para fechar.
        </Text>
        <Text variant="p2" color="muted">
          O corpo rola quando o conteúdo é grande e sobe acima do teclado.
        </Text>
      </Modal>
    </ShowcaseSection>
  );
}

const styles = StyleSheet.create({
  trigger: {
    alignSelf: "flex-start",
  },
});
