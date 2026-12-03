/**
 * Vocabulário de analytics compartilhado pelos templates server, web e app.
 * Nomes e valores precisam ser idênticos nos três repositórios.
 * Eventos `$` do PostHog (`$pageview`, `$screen`, `$exception`) não são definidos aqui.
 */
export const ANALYTICS_EVENTS = {
  USER_SIGNED_IN: "user_signed_in",
  USER_SIGNED_OUT: "user_signed_out",
  USER_REGISTERED: "user_registered",
  JOB_EXECUTED: "job_executed",
} as const;

export type AnalyticsEventName =
  (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

export const ANALYTICS_PLATFORMS = ["server", "web", "mobile"] as const;

/**
 * Chaves que nunca podem ir como propriedade de evento (PII e credenciais).
 * A lista é exata e minúscula: normalizar a caixa na comparação é de quem consome.
 */
export const FORBIDDEN_PROPERTY_KEYS = [
  "password",
  "token",
  "authorization",
  "cpf",
  "cnpj",
  "email",
] as const;

export interface AnalyticsGlobalProperties {
  app_environment: string;
  app_platform: (typeof ANALYTICS_PLATFORMS)[number];
  app_name: string;
  app_version: string;
  /** Só presente quando o usuário tem empresa; nunca `""` nem `null`. */
  company_id?: string;
  is_internal: boolean;
}

type ForbiddenPropertyKey = (typeof FORBIDDEN_PROPERTY_KEYS)[number];

/** Recusa no tipo as chaves proibidas, inclusive quando chegam por spread (que escapa da checagem de excesso). */
type WithoutForbiddenKeys<Properties> = Properties &
  Partial<Record<ForbiddenPropertyKey, never>>;

export type AnalyticsEventProperties = {
  [
    EventName in AnalyticsEventName
  ]: WithoutForbiddenKeys<AnalyticsGlobalProperties>;
};

/**
 * Função de captura de evento. O `distinct_id` associado é sempre o `user.id`
 * (UUID v7): nunca e-mail, nunca um literal como `"anonymous"`.
 */
export type AnalyticsCapture = <EventName extends AnalyticsEventName>(
  event: EventName,
  properties: AnalyticsEventProperties[EventName],
) => void;
