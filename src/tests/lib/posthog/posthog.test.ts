import { ANALYTICS_EVENTS } from "@/lib/analytics";

interface MockEnv {
  EXPO_PUBLIC_PROJECT_NAME: string;
  EXPO_PUBLIC_PROJECT_ENVIRONMENT?: string;
  EXPO_PUBLIC_POSTHOG_API_KEY?: string;
  EXPO_PUBLIC_POSTHOG_HOST?: string;
}

interface MockCaptureEvent {
  event: string;
  properties?: Record<string, unknown>;
  $set?: Record<string, unknown>;
  $set_once?: Record<string, unknown>;
}

interface MockPostHogOptions {
  host?: string;
  disabled?: boolean;
  captureAppLifecycleEvents?: boolean;
  before_send?: (event: MockCaptureEvent) => MockCaptureEvent | null;
}

const mockEnv: MockEnv = { EXPO_PUBLIC_PROJECT_NAME: "App" };
const mockRelease: { appVersion: string | undefined; updateId: string | null } =
  {
    appVersion: "1.0.0",
    updateId: null,
  };
const mockApplication: {
  nativeApplicationVersion: string | null;
  nativeBuildVersion: string | null;
} = {
  nativeApplicationVersion: "2.3.0",
  nativeBuildVersion: "42",
};
const mockConstructor = jest.fn();
const mockRegister = jest.fn(() => Promise.resolve());
const mockCapture = jest.fn();

jest.mock("@/lib/env", () => ({
  get env() {
    return mockEnv;
  },
}));

jest.mock("@/lib/release", () => ({
  getAppRelease: () => ({ ...mockRelease }),
}));

jest.mock("expo-application", () => ({
  get nativeApplicationVersion() {
    return mockApplication.nativeApplicationVersion;
  },
  get nativeBuildVersion() {
    return mockApplication.nativeBuildVersion;
  },
}));

jest.mock("posthog-react-native", () => ({
  __esModule: true,
  default: class {
    register = mockRegister;
    capture = mockCapture;
    constructor(apiKey: string, options: MockPostHogOptions) {
      mockConstructor(apiKey, options);
    }
  },
}));

const globalWithDev = globalThis as unknown as { __DEV__: boolean };
const originalDev = globalWithDev.__DEV__;

type PostHogModule = typeof import("@/lib/posthog");

function loadPostHogModule(isDev: boolean): PostHogModule {
  globalWithDev.__DEV__ = isDev;
  let loaded: PostHogModule | undefined;
  jest.isolateModules(() => {
    loaded = jest.requireActual<PostHogModule>("@/lib/posthog");
  });
  if (!loaded) {
    throw new Error("módulo @/lib/posthog não carregou");
  }
  return loaded;
}

function getClientOptions(): MockPostHogOptions {
  const [, options] = mockConstructor.mock.calls[0] as [
    string,
    MockPostHogOptions,
  ];
  return options;
}

function getRegisteredProperties(): Record<string, unknown> {
  const [properties] = mockRegister.mock.calls[0] as unknown as [
    Record<string, unknown>,
  ];
  return properties;
}

function enableAnalyticsEnv(): void {
  mockEnv.EXPO_PUBLIC_POSTHOG_API_KEY = "phc_test_key";
  mockEnv.EXPO_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com";
}

describe("posthog", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.EXPO_PUBLIC_PROJECT_NAME = "App";
    mockEnv.EXPO_PUBLIC_PROJECT_ENVIRONMENT = "Sandbox";
    delete mockEnv.EXPO_PUBLIC_POSTHOG_API_KEY;
    delete mockEnv.EXPO_PUBLIC_POSTHOG_HOST;
    mockRelease.appVersion = "1.0.0";
    mockRelease.updateId = null;
    mockApplication.nativeApplicationVersion = "2.3.0";
    mockApplication.nativeBuildVersion = "42";
  });

  afterAll(() => {
    globalWithDev.__DEV__ = originalDev;
  });

  describe("ativação", () => {
    it("fica desligado sem chave", () => {
      mockEnv.EXPO_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com";
      loadPostHogModule(false);

      expect(mockConstructor).toHaveBeenCalledWith(
        "disabled",
        expect.anything(),
      );
      expect(getClientOptions().disabled).toBe(true);
      expect(mockRegister).not.toHaveBeenCalled();
    });

    it("sem chave, o SDK real não faz console.error com o token e as opções usados", () => {
      mockEnv.EXPO_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com";
      loadPostHogModule(false);
      const [projectToken, options] = mockConstructor.mock.calls[0] as [
        string,
        MockPostHogOptions,
      ];
      const consoleErrorSpy = jest
        .spyOn(console, "error")
        .mockImplementation(() => undefined);

      const RealPostHog = jest.requireActual<
        typeof import("posthog-react-native")
      >("posthog-react-native").default;
      const realClient = new RealPostHog(projectToken, options);

      expect(consoleErrorSpy).not.toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
      void realClient.shutdown();
    });

    it("fica desligado com chave vazia", () => {
      mockEnv.EXPO_PUBLIC_POSTHOG_API_KEY = "";
      mockEnv.EXPO_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com";
      loadPostHogModule(false);

      expect(getClientOptions().disabled).toBe(true);
    });

    it("o env converte chave e host vazios em undefined", () => {
      const originalProcessEnv = process.env;
      process.env = {
        ...originalProcessEnv,
        EXPO_PUBLIC_API_URL: "http://localhost:8080/api",
        EXPO_PUBLIC_POSTHOG_API_KEY: "",
        EXPO_PUBLIC_POSTHOG_HOST: "",
      };
      let realEnv: MockEnv | undefined;
      jest.isolateModules(() => {
        realEnv = jest.requireActual<{ env: MockEnv }>("@/lib/env").env;
      });
      process.env = originalProcessEnv;

      expect(realEnv?.EXPO_PUBLIC_POSTHOG_API_KEY).toBeUndefined();
      expect(realEnv?.EXPO_PUBLIC_POSTHOG_HOST).toBeUndefined();
    });

    it("fica desligado em desenvolvimento, mesmo com chave e host", () => {
      enableAnalyticsEnv();
      loadPostHogModule(true);

      expect(getClientOptions().disabled).toBe(true);
      expect(mockRegister).not.toHaveBeenCalled();
    });

    it("fica desligado com chave e sem host", () => {
      mockEnv.EXPO_PUBLIC_POSTHOG_API_KEY = "phc_test_key";
      loadPostHogModule(false);

      expect(getClientOptions().disabled).toBe(true);
    });

    it("fica desligado com host e sem chave", () => {
      mockEnv.EXPO_PUBLIC_POSTHOG_HOST = "https://eu.i.posthog.com";
      loadPostHogModule(false);

      expect(getClientOptions().disabled).toBe(true);
    });

    it("liga só com chave, host e fora de desenvolvimento, sem desligar o ciclo de vida", () => {
      enableAnalyticsEnv();
      loadPostHogModule(false);

      expect(mockConstructor).toHaveBeenCalledWith(
        "phc_test_key",
        expect.anything(),
      );
      const options = getClientOptions();
      expect(options.disabled).toBe(false);
      expect(options.host).toBe("https://eu.i.posthog.com");
      expect(options.captureAppLifecycleEvents).not.toBe(false);
    });
  });

  describe("propriedades globais", () => {
    it("registra ambiente, plataforma, nome, versão com build e o id do update", () => {
      enableAnalyticsEnv();
      mockRelease.updateId = "3f1c2a9e-0b6d-4c1e-9a7f-5d2e8b4c6a10";
      loadPostHogModule(false);

      expect(getRegisteredProperties()).toStrictEqual({
        app_environment: "Sandbox",
        app_platform: "mobile",
        app_name: "App",
        app_version: "2.3.0 (42)",
        app_update_id: "3f1c2a9e-0b6d-4c1e-9a7f-5d2e8b4c6a10",
      });
    });

    it("getAnalyticsGlobalProperties devolve os mesmos valores registrados", () => {
      enableAnalyticsEnv();
      const { getAnalyticsGlobalProperties } = loadPostHogModule(false);

      expect(getAnalyticsGlobalProperties()).toStrictEqual(
        getRegisteredProperties(),
      );
    });

    it("registra o id do update vazio quando não há update aplicado", () => {
      enableAnalyticsEnv();
      loadPostHogModule(false);

      expect(getRegisteredProperties().app_update_id).toBeNull();
    });

    it.each([undefined, ""])(
      "omite o ambiente quando vem %p",
      (environment) => {
        enableAnalyticsEnv();
        mockEnv.EXPO_PUBLIC_PROJECT_ENVIRONMENT = environment;
        loadPostHogModule(false);

        expect(getRegisteredProperties()).not.toHaveProperty("app_environment");
      },
    );

    it("usa a versão nativa do expo-application, não a do release", () => {
      enableAnalyticsEnv();
      mockRelease.appVersion = "9.9.9";
      loadPostHogModule(false);

      expect(getRegisteredProperties().app_version).toBe("2.3.0 (42)");
    });

    it("usa só a versão nativa quando não há número de build", () => {
      enableAnalyticsEnv();
      mockApplication.nativeBuildVersion = null;
      loadPostHogModule(false);

      expect(getRegisteredProperties().app_version).toBe("2.3.0");
    });

    it("cai para a versão do release quando o expo-application devolve null (web)", () => {
      enableAnalyticsEnv();
      mockApplication.nativeApplicationVersion = null;
      mockApplication.nativeBuildVersion = null;
      loadPostHogModule(false);

      expect(getRegisteredProperties().app_version).toBe("1.0.0");
    });

    it("omite a versão quando nem o expo-application nem o release têm versão", () => {
      enableAnalyticsEnv();
      mockApplication.nativeApplicationVersion = null;
      mockApplication.nativeBuildVersion = null;
      mockRelease.appVersion = undefined;
      loadPostHogModule(false);

      expect(getRegisteredProperties()).not.toHaveProperty("app_version");
    });

    it("não registra identidade nem nome do usuário", () => {
      enableAnalyticsEnv();
      loadPostHogModule(false);

      const properties = getRegisteredProperties();
      expect(properties).not.toHaveProperty("company_id");
      expect(properties).not.toHaveProperty("is_internal");
      expect(properties).not.toHaveProperty("name");
    });

    it("reaplica os globais quando chamado de novo (depois de um reset)", async () => {
      enableAnalyticsEnv();
      const { registerAnalyticsGlobalProperties } = loadPostHogModule(false);

      await registerAnalyticsGlobalProperties();

      expect(mockRegister).toHaveBeenCalledTimes(2);
    });
  });

  describe("denylist no before_send", () => {
    function getBeforeSend(): NonNullable<MockPostHogOptions["before_send"]> {
      loadPostHogModule(false);
      const beforeSend = getClientOptions().before_send;
      if (!beforeSend) {
        throw new Error("before_send não configurado");
      }
      return beforeSend;
    }

    it.each([
      "password",
      "token",
      "authorization",
      "cpf",
      "cnpj",
      "email",
      "Email",
      "TOKEN",
    ])("derruba o evento com a chave %p", (key) => {
      const beforeSend = getBeforeSend();

      expect(
        beforeSend({ event: "user_signed_in", properties: { [key]: "x" } }),
      ).toBeNull();
    });

    it("derruba o evento com chave proibida em $set", () => {
      const beforeSend = getBeforeSend();

      expect(
        beforeSend({
          event: "$identify",
          properties: {},
          $set: { email: "x" },
        }),
      ).toBeNull();
    });

    it("deixa passar o evento limpo", () => {
      const beforeSend = getBeforeSend();
      const event = {
        event: "user_signed_in",
        properties: { app_name: "App" },
      };

      expect(beforeSend(event)).toBe(event);
    });
  });

  describe("captureAnalyticsEvent", () => {
    const baseProperties = {
      app_environment: "Sandbox",
      app_platform: "mobile" as const,
      app_name: "App",
      app_version: "1.0.0 (42)",
      is_internal: false,
    };

    it("envia o evento com as propriedades e company_id quando presente", () => {
      enableAnalyticsEnv();
      const { captureAnalyticsEvent } = loadPostHogModule(false);

      captureAnalyticsEvent(ANALYTICS_EVENTS.USER_SIGNED_IN, {
        ...baseProperties,
        company_id: "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
      });

      expect(mockCapture).toHaveBeenCalledWith("user_signed_in", {
        ...baseProperties,
        company_id: "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
      });
    });

    it("omite company_id vazio", () => {
      enableAnalyticsEnv();
      const { captureAnalyticsEvent } = loadPostHogModule(false);

      captureAnalyticsEvent(ANALYTICS_EVENTS.USER_SIGNED_OUT, {
        ...baseProperties,
        company_id: "",
      });

      expect(mockCapture).toHaveBeenCalledWith(
        "user_signed_out",
        baseProperties,
      );
    });

    it("omite app_environment vazio", () => {
      enableAnalyticsEnv();
      const { captureAnalyticsEvent } = loadPostHogModule(false);

      captureAnalyticsEvent(ANALYTICS_EVENTS.USER_SIGNED_IN, {
        ...baseProperties,
        app_environment: "",
      });

      const { app_environment: _omitted, ...withoutEnvironment } =
        baseProperties;
      expect(mockCapture).toHaveBeenCalledWith(
        "user_signed_in",
        withoutEnvironment,
      );
    });

    it("omite app_version vazio", () => {
      enableAnalyticsEnv();
      const { captureAnalyticsEvent } = loadPostHogModule(false);

      captureAnalyticsEvent(ANALYTICS_EVENTS.USER_SIGNED_IN, {
        ...baseProperties,
        app_version: "",
      });

      const { app_version: _omitted, ...withoutVersion } = baseProperties;
      expect(mockCapture).toHaveBeenCalledWith(
        "user_signed_in",
        withoutVersion,
      );
    });
  });
});
