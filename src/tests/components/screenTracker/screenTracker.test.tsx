import { Redirect, router, Slot, Stack } from "expo-router";
import { act, renderRouter, testRouter } from "expo-router/testing-library";
import { Text } from "react-native";

import { ScreenTracker } from "@/components/screenTracker";
import { useSessionStore } from "@/stores/sessionStore";

const mockScreen = jest.fn(
  (_name: string, _properties?: Record<string, string>) => Promise.resolve(),
);

jest.mock("@/lib/posthog", () => ({
  posthog: {
    screen: (name: string, properties?: Record<string, string>) =>
      mockScreen(name, properties),
  },
}));

jest.mock("@/stores/sessionStore", () => {
  const { create } = jest.requireActual<typeof import("zustand")>("zustand");
  return { useSessionStore: create(() => ({ status: "authenticated" })) };
});

// O Stack do expo-router lê os contextos de safe area, que o mock global não tem.
jest.mock(
  "react-native-safe-area-context",
  () =>
    jest.requireActual<{ default: object }>(
      "react-native-safe-area-context/jest/mock",
    ).default,
);

function RootLayout() {
  return (
    <>
      <Slot />
      <ScreenTracker />
    </>
  );
}

// Espelha `src/app/(app)/_layout.tsx`: sem sessão, a tela protegida renderiza
// e redireciona para o login.
function AppLayout() {
  const status = useSessionStore((state) => state.status);
  if (status === "unauthenticated") {
    return <Redirect href="/login" />;
  }
  return <Stack screenOptions={{ headerShown: false }} />;
}

function Page() {
  return <Text>Página</Text>;
}

const routes = {
  _layout: RootLayout,
  "(app)/_layout": AppLayout,
  "(app)/index": Page,
  "(app)/explore": Page,
  "(app)/profile": Page,
  "(app)/users/[id]": Page,
  "(app)/reset/[token]": Page,
  "(auth)/login": Page,
  "+not-found": Page,
};

async function renderAt(initialUrl: string) {
  const result = await renderRouter(routes, { initialUrl });
  await result.findAllByText("Página");
  return result;
}

beforeEach(() => {
  mockScreen.mockClear();
  useSessionStore.setState({ status: "authenticated" });
});

describe("ScreenTracker", () => {
  it("registra cada aba uma vez, pelo padrão da rota e sem o grupo", async () => {
    await renderAt("/");
    await testRouter.push("/explore");
    await testRouter.push("/profile");

    expect(mockScreen.mock.calls).toEqual([
      ["/", {}],
      ["/explore", {}],
      ["/profile", {}],
    ]);
  });

  it("A, B, A registra as três telas", async () => {
    await renderAt("/");
    await testRouter.push("/explore");
    await testRouter.back("/");

    expect(mockScreen.mock.calls.map(([name]) => name)).toEqual([
      "/",
      "/explore",
      "/",
    ]);
  });

  it("não repete a tela ao re-renderizar com os mesmos params de rota", async () => {
    const result = await renderAt("/explore");
    await act(() => router.setParams({ tab: "recentes" }));

    expect(result.getPathnameWithParams()).toBe("/explore?tab=recentes");
    expect(mockScreen).toHaveBeenCalledTimes(1);
  });

  it("sem sessão, o redirecionamento registra só o login", async () => {
    useSessionStore.setState({ status: "unauthenticated" });
    await renderAt("/");

    expect(mockScreen.mock.calls).toEqual([["/login", {}]]);
  });

  it("no logout, registra só o login depois da tela de onde saiu", async () => {
    await renderAt("/profile");
    await act(() => useSessionStore.setState({ status: "unauthenticated" }));

    expect(mockScreen.mock.calls).toEqual([
      ["/profile", {}],
      ["/login", {}],
    ]);
  });

  it("rota dinâmica leva o padrão no nome e só o segmento como propriedade", async () => {
    await renderAt("/users/42?email=fulano@example.com&tab=posts");

    expect(mockScreen.mock.calls).toEqual([["/users/[id]", { id: "42" }]]);
  });

  it("segmento com chave do denylist não é enviado", async () => {
    await renderAt("/reset/abc123");

    expect(mockScreen.mock.calls).toEqual([["/reset/[token]", {}]]);
  });

  it("rota inexistente registra o padrão, sem o caminho digitado", async () => {
    await renderAt("/caminho/digitado?x=1");

    expect(mockScreen.mock.calls).toEqual([["/+not-found", {}]]);
  });

  it("falha do PostHog vira aviso, sem lançar", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockScreen.mockRejectedValueOnce(new Error("offline"));

    await renderAt("/");

    await act(async () => {});
    expect(warn).toHaveBeenCalledWith(
      "[analytics] Falha ao registrar a tela.",
      expect.any(Error),
    );
    warn.mockRestore();
  });
});
