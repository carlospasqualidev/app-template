import type { IUser } from "@/types/user/types";

interface SentEvent {
  event: string;
  properties?: Record<string, unknown>;
}

const mockSent: SentEvent[] = [];

jest.mock("@/lib/env", () => ({
  env: {
    EXPO_PUBLIC_PROJECT_NAME: "App",
    EXPO_PUBLIC_PROJECT_ENVIRONMENT: "Sandbox",
    EXPO_PUBLIC_POSTHOG_API_KEY: "phc_test_key",
    EXPO_PUBLIC_POSTHOG_HOST: "https://eu.i.posthog.com",
  },
}));

jest.mock("@/lib/release", () => ({
  getAppRelease: () => ({ appVersion: "1.0.0", updateId: null }),
}));

jest.mock("expo-application", () => ({
  nativeApplicationVersion: "1.0.0",
  nativeBuildVersion: "1",
}));

// SDK real, só com persistência em memória e a saída interceptada no `before_send`.
jest.mock("posthog-react-native", () => {
  const actual = jest.requireActual<typeof import("posthog-react-native")>(
    "posthog-react-native",
  );
  const RealPostHog = actual.default;
  class TestPostHog extends RealPostHog {
    constructor(
      apiKey: string,
      options: ConstructorParameters<typeof RealPostHog>[1],
    ) {
      super(apiKey, {
        ...options,
        persistence: "memory",
        captureAppLifecycleEvents: false,
        before_send: (event) => {
          mockSent.push(JSON.parse(JSON.stringify(event)) as SentEvent);
          return null;
        },
      });
    }
  }
  return { ...actual, __esModule: true, default: TestPostHog };
});

const globalWithDev = globalThis as unknown as { __DEV__: boolean };
const originalDev = globalWithDev.__DEV__;

const internalUser: IUser = {
  id: "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
  name: "Ana Souza",
  email: "ana@adasoftwarehouse.com",
  image: null,
  companyId: "company-alfa",
};

type PostHogModule = typeof import("@/lib/posthog");
type AnalyticsUserModule = typeof import("@/lib/analyticsUser");

function loadModules(): {
  posthogModule: PostHogModule;
  analyticsUser: AnalyticsUserModule;
} {
  globalWithDev.__DEV__ = false;
  let loaded:
    | { posthogModule: PostHogModule; analyticsUser: AnalyticsUserModule }
    | undefined;
  jest.isolateModules(() => {
    loaded = {
      posthogModule: jest.requireActual<PostHogModule>("@/lib/posthog"),
      analyticsUser: jest.requireActual<AnalyticsUserModule>(
        "@/lib/analyticsUser",
      ),
    };
  });
  if (!loaded) {
    throw new Error("módulos não carregaram");
  }
  return loaded;
}

async function screenEvent(
  posthogModule: PostHogModule,
  name: string,
): Promise<SentEvent> {
  mockSent.length = 0;
  await posthogModule.posthog.screen(name);
  const sent = mockSent.find((event) => event.event === "$screen");
  if (!sent) {
    throw new Error("$screen não foi enviado");
  }
  return sent;
}

describe("super properties do usuário (SDK real)", () => {
  afterAll(() => {
    globalWithDev.__DEV__ = originalDev;
  });

  it("$screen depois do login leva is_internal e company_id; depois do signOut, nenhum dos dois", async () => {
    const { posthogModule, analyticsUser } = loadModules();
    await posthogModule.posthog.ready();

    await analyticsUser.identifyAnalyticsUser(internalUser);
    const afterSignIn = await screenEvent(posthogModule, "Home");
    expect(afterSignIn.properties).toMatchObject({
      is_internal: true,
      company_id: "company-alfa",
      app_name: "App",
    });

    await analyticsUser.resetAnalyticsUser();
    const afterSignOut = await screenEvent(posthogModule, "Login");
    expect(afterSignOut.properties).not.toHaveProperty("is_internal");
    expect(afterSignOut.properties).not.toHaveProperty("company_id");
    expect(afterSignOut.properties).toMatchObject({ app_name: "App" });
  });

  it("usuário sem company_id não herda o do anterior", async () => {
    const { posthogModule, analyticsUser } = loadModules();
    await posthogModule.posthog.ready();

    await analyticsUser.identifyAnalyticsUser(internalUser);
    await analyticsUser.identifyAnalyticsUser({
      ...internalUser,
      id: "0190a1b2-c3d4-7e5f-8a9b-bbbbbbbbbbbb",
      email: "bruno@example.com",
      companyId: undefined,
    });

    const screen = await screenEvent(posthogModule, "Home");
    expect(screen.properties).toMatchObject({ is_internal: false });
    expect(screen.properties).not.toHaveProperty("company_id");
  });
});
