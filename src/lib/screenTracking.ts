import { FORBIDDEN_PROPERTY_KEYS } from "@/lib/analytics";

/** Params como o `useGlobalSearchParams` devolve: segmentos da rota e query juntos. */
export type ScreenRouteParams = Readonly<
  Record<string, string | string[] | undefined>
>;

export type ScreenProperties = Record<string, string>;

const GROUP_SEGMENT = /^\(.+\)$/;
/** Só `[x]`: o catch-all `[...x]` pode carregar o caminho digitado e fica só no nome. */
const DYNAMIC_SEGMENT = /^\[(?!\.\.\.)(.+)\]$/;

const forbiddenPropertyKeys = new Set<string>(FORBIDDEN_PROPERTY_KEYS);

/**
 * Nome estável da tela: o padrão da rota, sem grupos e sem valores.
 * Ex.: `["(app)"]` -> `/`, `["(app)", "users", "[id]"]` -> `/users/[id]`.
 */
export function getScreenName(segments: readonly string[]): string {
  const pathSegments = segments.filter(
    (segment) => !GROUP_SEGMENT.test(segment),
  );
  return `/${pathSegments.join("/")}`;
}

function getDynamicSegmentKey(segment: string): string | undefined {
  return DYNAMIC_SEGMENT.exec(segment)?.at(1);
}

/**
 * Valores dos segmentos dinâmicos `[x]` (ID opaco) da rota atual.
 * Catch-all `[...x]`, query string, param que não é segmento da rota e
 * chave do denylist (qualquer caixa) nunca entram.
 */
export function getScreenProperties(
  segments: readonly string[],
  params: ScreenRouteParams,
): ScreenProperties {
  const paramsByKey = new Map(Object.entries(params));
  const entries: [string, string][] = [];

  for (const segment of segments) {
    const key = getDynamicSegmentKey(segment);
    if (!key || forbiddenPropertyKeys.has(key.toLowerCase())) {
      continue;
    }
    const value = paramsByKey.get(key);
    if (typeof value === "string" && value) {
      entries.push([key, value]);
    }
  }

  return Object.fromEntries(entries);
}
