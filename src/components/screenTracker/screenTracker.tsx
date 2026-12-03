import { useGlobalSearchParams, useSegments } from "expo-router";
import { useEffect, useRef } from "react";

import { posthog } from "@/lib/posthog";
import { getScreenName, getScreenProperties } from "@/lib/screenTracking";
import { useSessionStore } from "@/stores/sessionStore";

const PROTECTED_GROUP = "(app)";

/**
 * Registra o `$screen` a cada troca de tela (o Expo Router não tem captura
 * automática). Montado só com o navegador de rotas de pé. Pula a tela
 * protegida que renderiza sem sessão antes do redirecionamento para o login
 * e a repetição da mesma tela com os mesmos params.
 */
export function ScreenTracker(): null {
  const segments = useSegments();
  const params = useGlobalSearchParams();
  const status = useSessionStore((state) => state.status);
  const lastScreenKey = useRef<string | null>(null);

  useEffect(() => {
    const isRedirectingToLogin =
      status === "unauthenticated" && segments.at(0) === PROTECTED_GROUP;
    if (isRedirectingToLogin) {
      return;
    }

    const screenName = getScreenName(segments);
    const screenProperties = getScreenProperties(segments, params);
    const screenKey = JSON.stringify([screenName, screenProperties]);
    if (screenKey === lastScreenKey.current) {
      return;
    }
    lastScreenKey.current = screenKey;

    posthog.screen(screenName, screenProperties).catch((error: unknown) => {
      console.warn("[analytics] Falha ao registrar a tela.", error);
    });
  }, [segments, params, status]);

  return null;
}
