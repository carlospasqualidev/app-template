import { type ErrorBoundaryProps, Redirect, useSegments } from "expo-router";
import { Blocks, Newspaper, User } from "lucide-react-native";
import { useEffect, useRef } from "react";

import { ErrorFallback } from "@/components/errorFallback";
import { TabBar, type ITab } from "@/components/tabBar";
import { reportScreenError } from "@/lib/errorReporting";
import { getScreenName } from "@/lib/screenTracking";
import { useSessionStore } from "@/stores/sessionStore";

const tabs: ITab[] = [
  { name: "index", href: "/", label: "Componentes", icon: Blocks },
  { name: "explore", href: "/explore", label: "Feed", icon: Newspaper },
  { name: "profile", href: "/profile", label: "Perfil", icon: User },
];

export default function AppLayout() {
  const status = useSessionStore((state) => state.status);

  // A validação/boot acontece no layout raiz; aqui a sessão já está resolvida.
  if (status === "unauthenticated") {
    return <Redirect href="/login" />;
  }

  return <TabBar tabs={tabs} />;
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const screenName = getScreenName(useSegments());
  // O ref segura o reporte repetido do mesmo erro (StrictMode, troca de rota).
  const reportedError = useRef<Error | null>(null);

  useEffect(() => {
    if (reportedError.current === error) {
      return;
    }
    reportedError.current = error;
    reportScreenError(error, screenName);
  }, [error, screenName]);

  return <ErrorFallback error={error} onRetry={retry} />;
}
