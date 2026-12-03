import { type AnalyticsEventName } from "@/lib/analytics";
import {
  captureAnalyticsEvent,
  getAnalyticsGlobalProperties,
  posthog,
  registerAnalyticsGlobalProperties,
} from "@/lib/posthog";
import type { IUser } from "@/types/user/types";

const INTERNAL_EMAIL_DOMAIN = "@adasoftwarehouse.com";

interface AnalyticsUserProperties {
  is_internal: boolean;
  company_id?: string;
}

/** Só `is_internal` e `company_id`: nome e e-mail nunca vão ao analytics (LGPD). */
function buildUserProperties(user: IUser): AnalyticsUserProperties {
  const properties: AnalyticsUserProperties = {
    is_internal: user.email.toLowerCase().endsWith(INTERNAL_EMAIL_DOMAIN),
  };
  if (user.companyId) {
    properties.company_id = user.companyId;
  }
  return properties;
}

/** Identifica a pessoa no PostHog pelo `user.id` opaco. */
export function identifyAnalyticsUser(user: IUser): void {
  posthog.identify(user.id, { ...buildUserProperties(user) });
}

/** Libera a identidade e registra de novo os globais, que o `reset()` apaga. */
export async function resetAnalyticsUser(): Promise<void> {
  posthog.reset();
  await registerAnalyticsGlobalProperties().catch((error: unknown) => {
    console.warn(
      "[analytics] Falha ao registrar as propriedades globais.",
      error,
    );
  });
}

/** Evento de usuário: globais do app, `is_internal` e `company_id` opcional. */
export function captureUserEvent(event: AnalyticsEventName, user: IUser): void {
  const { app_platform, app_name, app_environment, app_version } =
    getAnalyticsGlobalProperties();
  captureAnalyticsEvent(event, {
    app_platform,
    app_name,
    app_environment: app_environment ?? "",
    app_version: app_version ?? "",
    ...buildUserProperties(user),
  });
}
