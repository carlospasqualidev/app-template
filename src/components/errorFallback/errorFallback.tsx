import { TriangleAlert } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet } from "react-native-unistyles";

import { Button } from "@/components/button";
import { Empty } from "@/components/empty";

interface IErrorFallbackProps {
  error?: Error;
  onRetry: () => void;
}

/**
 * Fallback de erro de rota protegida (exportado como `ErrorBoundary` no layout).
 * Mensagem amigável em pt-BR + "Tentar novamente" — nunca expõe stack ao usuário.
 */
export function ErrorFallback({ error, onRetry }: IErrorFallbackProps) {
  if (__DEV__ && error) {
    console.error(error);
  }

  return (
    <SafeAreaView style={styles.container}>
      <Empty
        icon={TriangleAlert}
        title="Algo deu errado"
        description="Não foi possível carregar esta tela. Tente novamente."
        action={
          <Button variant="outline" onPress={onRetry}>
            Tentar novamente
          </Button>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
}));
