import { Stack } from "expo-router";
import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { StrictMode } from "react";
import { Text } from "react-native";

import { ErrorBoundary } from "@/app/(app)/_layout";

const mockCaptureException = jest.fn();

jest.mock("@/lib/posthog", () => ({
  posthog: {
    captureException: (...args: unknown[]) => mockCaptureException(...args),
  },
}));

// O Stack do expo-router lê os contextos de safe area, que o mock global não tem.
jest.mock(
  "react-native-safe-area-context",
  () =>
    jest.requireActual<{ default: object }>(
      "react-native-safe-area-context/jest/mock",
    ).default,
);

const renderState = { shouldThrow: true };

// O layout real monta o `TabBar`; aqui só o `ErrorBoundary` exportado é o real.
function AppLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

// Cada render que lança cria um `Error` novo, como num retry que volta a falhar.
function FailingPage() {
  if (renderState.shouldThrow) {
    throw new Error("Falha de fulano.ficticio@example.com");
  }
  return <Text>Página</Text>;
}

function Page() {
  return <Text>Página</Text>;
}

const routes = {
  "(app)/_layout": { default: AppLayout, ErrorBoundary },
  "(app)/index": Page,
  "(app)/explore": FailingPage,
  "(app)/users/[id]": FailingPage,
};

beforeEach(() => {
  mockCaptureException.mockClear();
  renderState.shouldThrow = true;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ErrorBoundary de (app)", () => {
  it("mostra o fallback e reporta o erro uma vez, com o nome da tela", async () => {
    await renderRouter(routes, { initialUrl: "/explore" });

    expect(await screen.findByText("Algo deu errado")).toBeOnTheScreen();
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
    const [reported, properties] = mockCaptureException.mock.calls[0] ?? [];
    expect(reported).toBeInstanceOf(Error);
    expect((reported as Error).message).toBe("");
    expect(properties).toStrictEqual({ $screen_name: "/explore" });
  });

  it("rota dinâmica leva o padrão, sem o valor", async () => {
    await renderRouter(routes, { initialUrl: "/users/42" });

    await screen.findByText("Algo deu errado");
    expect(mockCaptureException.mock.calls[0]?.[1]).toStrictEqual({
      $screen_name: "/users/[id]",
    });
  });

  it("em StrictMode, o render e o efeito em dobro não repetem o reporte", async () => {
    await renderRouter(routes, { initialUrl: "/explore", wrapper: StrictMode });

    await screen.findByText("Algo deu errado");
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });

  it("Tentar novamente que volta a lançar reporta só o erro novo", async () => {
    await renderRouter(routes, { initialUrl: "/explore" });
    await screen.findByText("Algo deu errado");
    expect(mockCaptureException).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByText("Tentar novamente"));

    expect(await screen.findByText("Algo deu errado")).toBeOnTheScreen();
    expect(mockCaptureException).toHaveBeenCalledTimes(2);
  });

  it("Tentar novamente que dá certo volta para a tela, sem novo reporte", async () => {
    await renderRouter(routes, { initialUrl: "/explore" });
    await screen.findByText("Algo deu errado");

    renderState.shouldThrow = false;
    await fireEvent.press(screen.getByText("Tentar novamente"));

    expect(await screen.findByText("Página")).toBeOnTheScreen();
    expect(mockCaptureException).toHaveBeenCalledTimes(1);
  });
});
