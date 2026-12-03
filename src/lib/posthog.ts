import * as Application from "expo-application";
import PostHog, { type PostHogOptions } from "posthog-react-native";

import {
  FORBIDDEN_PROPERTY_KEYS,
  type AnalyticsCapture,
  type AnalyticsGlobalProperties,
} from "@/lib/analytics";
import { env } from "@/lib/env";
import { getAppRelease } from "@/lib/release";

// O `posthog-react-native` não reexporta esses tipos do `@posthog/core`.
type BeforeSendFn = Exclude<
  NonNullable<PostHogOptions["before_send"]>,
  unknown[]
>;
type CaptureEvent = Parameters<BeforeSendFn>[0];
type PostHogEventProperties = Parameters<PostHog["register"]>[0];

const forbiddenPropertyKeys = new Set<string>(FORBIDDEN_PROPERTY_KEYS);

function hasForbiddenKey(
  properties: PostHogEventProperties | undefined,
): boolean {
  if (!properties) {
    return false;
  }
  return Object.keys(properties).some((key) =>
    forbiddenPropertyKeys.has(key.toLowerCase()),
  );
}

/** `before_send`: derruba o evento inteiro se alguma chave do denylist aparecer, em qualquer caixa. */
function dropEventWithForbiddenProperties(
  event: CaptureEvent,
): CaptureEvent | null {
  const carriesForbiddenKey =
    hasForbiddenKey(event.properties) ||
    hasForbiddenKey(event.$set) ||
    hasForbiddenKey(event.$set_once);
  return carriesForbiddenKey ? null : event;
}

/** Só liga com chave e host, fora de desenvolvimento. */
const isAnalyticsEnabled =
  !__DEV__ &&
  Boolean(env.EXPO_PUBLIC_POSTHOG_API_KEY) &&
  Boolean(env.EXPO_PUBLIC_POSTHOG_HOST);

/**
 * Token usado só com o analytics desligado: com token vazio o SDK faz
 * `console.error` a cada boot, mesmo com `disabled: true`.
 */
const DISABLED_PROJECT_TOKEN = "disabled";

const projectToken =
  isAnalyticsEnabled && env.EXPO_PUBLIC_POSTHOG_API_KEY
    ? env.EXPO_PUBLIC_POSTHOG_API_KEY
    : DISABLED_PROJECT_TOKEN;

/**
 * Cliente PostHog único do app. Desligado (`disabled: true`), não envia nada e
 * todos os métodos viram no-op, então pode ser chamado sem checar o ambiente.
 */
export const posthog = new PostHog(projectToken, {
  host: env.EXPO_PUBLIC_POSTHOG_HOST,
  disabled: !isAnalyticsEnabled,
  before_send: dropEventWithForbiddenProperties,
});

/**
 * Versão nativa mais o número de build, ex.: `1.0.0 (42)`. Sem versão nativa
 * (web), cai para a versão do release, sem build.
 */
function getAppVersion(releaseVersion: string | undefined): string | undefined {
  const nativeVersion = Application.nativeApplicationVersion;
  if (!nativeVersion) {
    return releaseVersion;
  }
  const buildNumber = Application.nativeBuildVersion;
  return buildNumber ? `${nativeVersion} (${buildNumber})` : nativeVersion;
}

/**
 * Propriedades globais do app. `app_environment` e `app_version` ficam ausentes
 * quando vazios; `app_update_id` é extensão só do app (`null` sem update).
 */
export type AppAnalyticsGlobalProperties = Pick<
  AnalyticsGlobalProperties,
  "app_platform" | "app_name"
> &
  Partial<
    Pick<AnalyticsGlobalProperties, "app_environment" | "app_version">
  > & {
    app_update_id: string | null;
  };

/** Os mesmos valores que o `register()` usa, para quem precisa preencher o tipo do evento. */
export function getAnalyticsGlobalProperties(): AppAnalyticsGlobalProperties {
  const { appVersion, updateId } = getAppRelease();
  const properties: AppAnalyticsGlobalProperties = {
    app_platform: "mobile",
    app_name: env.EXPO_PUBLIC_PROJECT_NAME,
    app_update_id: updateId,
  };

  const appEnvironment = env.EXPO_PUBLIC_PROJECT_ENVIRONMENT;
  if (appEnvironment) {
    properties.app_environment = appEnvironment;
  }

  const appVersionWithBuild = getAppVersion(appVersion);
  if (appVersionWithBuild) {
    properties.app_version = appVersionWithBuild;
  }

  return properties;
}

/**
 * Registra as propriedades globais do app em todo evento. O `reset()` do
 * PostHog apaga as super properties: chame de novo logo depois de cada reset.
 */
export function registerAnalyticsGlobalProperties(): Promise<void> {
  return posthog.register(getAnalyticsGlobalProperties());
}

if (isAnalyticsEnabled) {
  registerAnalyticsGlobalProperties().catch((error: unknown) => {
    console.warn(
      "[analytics] Falha ao registrar as propriedades globais.",
      error,
    );
  });
}

/** Captura tipada contra o vocabulário do `@/lib/analytics`. `app_environment`, `app_version` e `company_id` vazios são omitidos. */
export const captureAnalyticsEvent: AnalyticsCapture = (event, properties) => {
  const eventProperties: PostHogEventProperties = {
    app_platform: properties.app_platform,
    app_name: properties.app_name,
    is_internal: properties.is_internal,
  };
  if (properties.app_version) {
    eventProperties.app_version = properties.app_version;
  }
  if (properties.app_environment) {
    eventProperties.app_environment = properties.app_environment;
  }
  if (properties.company_id) {
    eventProperties.company_id = properties.company_id;
  }
  posthog.capture(event, eventProperties);
};
