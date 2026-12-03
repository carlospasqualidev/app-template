/**
 * Prova de compilação do contrato de `AnalyticsCapture`, checada pelo `tsc`.
 * Não é importado por ninguém. Se uma chamada marcada com `@ts-expect-error`
 * passar a compilar, o `tsc` falha por diretiva sem uso.
 */
import {
  ANALYTICS_EVENTS,
  type AnalyticsCapture,
  type AnalyticsGlobalProperties,
} from "@/lib/analytics";

declare const capture: AnalyticsCapture;

const globalProperties: AnalyticsGlobalProperties = {
  app_environment: "development",
  app_platform: "mobile",
  app_name: "app-template",
  app_version: "1.0.0",
  is_internal: true,
};

capture(ANALYTICS_EVENTS.USER_SIGNED_IN, globalProperties);
capture("user_signed_out", {
  ...globalProperties,
  company_id: "0190a6f2-0000-7000-8000-000000000000",
});

// @ts-expect-error evento fora de ANALYTICS_EVENTS não compila
capture("user_logged_in", globalProperties);

const looseEventName: string = ANALYTICS_EVENTS.USER_REGISTERED;
// @ts-expect-error string solta não compila, só a constante ou o literal da união
capture(looseEventName, globalProperties);

capture(ANALYTICS_EVENTS.USER_REGISTERED, {
  ...globalProperties,
  // @ts-expect-error propriedade fora das globais (como `name`) não compila
  name: "Fulano",
});

const propertiesWithEmail = {
  ...globalProperties,
  email: "fulano@example.com",
};
// @ts-expect-error chave proibida que chega por spread não compila
capture(ANALYTICS_EVENTS.USER_SIGNED_IN, propertiesWithEmail);
