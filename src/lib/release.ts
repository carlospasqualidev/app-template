import Constants from "expo-constants";
import * as Updates from "expo-updates";

/**
 * Identificação do release em execução, para analytics e diagnóstico.
 *
 * `appVersion` vem do `version` do `app.json` e fica `undefined` quando o
 * manifesto não está disponível. `updateId` é o id do update do EAS Update em
 * execução e fica `null` quando não há update aplicado (build embutido, dev
 * client ou `updates.enabled: false`, o padrão do template).
 */
export interface AppRelease {
  appVersion: string | undefined;
  updateId: string | null;
}

export function getAppRelease(): AppRelease {
  return {
    appVersion: Constants.expoConfig?.version,
    updateId: Updates.updateId,
  };
}
