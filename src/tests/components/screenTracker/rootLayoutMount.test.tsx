import { render, screen } from "@testing-library/react-native";

import RootLayout from "@/app/_layout";
import { useSessionStore } from "@/stores/sessionStore";

jest.mock("@/stores/sessionStore", () => {
  const { create } = jest.requireActual<typeof import("zustand")>("zustand");
  return {
    useSessionStore: create(() => ({ status: "idle", validate: jest.fn() })),
  };
});

jest.mock("@/components/screenTracker", () => {
  const { Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return { ScreenTracker: () => <Text>screen-tracker</Text> };
});

jest.mock("@/components/sessionBoot", () => {
  const { Text } =
    jest.requireActual<typeof import("react-native")>("react-native");
  return { SessionBoot: () => <Text>session-boot</Text> };
});

jest.mock("expo-router", () => ({ Stack: () => null }));
jest.mock("posthog-react-native", () => ({
  PostHogProvider: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@/lib/posthog", () => ({ posthog: {} }));
jest.mock("@/components/systemBars", () => ({
  SystemBarsBackground: () => null,
}));
jest.mock("react-native-edge-to-edge", () => ({ SystemBars: () => null }));
jest.mock("sonner-native", () => ({ Toaster: () => null }));
jest.mock("react-native-gesture-handler", () => ({
  GestureHandlerRootView: ({ children }: { children: React.ReactNode }) =>
    children,
}));
jest.mock("@/lib/queryClient", () => {
  const { QueryClient } = jest.requireActual<
    typeof import("@tanstack/react-query")
  >("@tanstack/react-query");
  return { queryClient: new QueryClient() };
});
jest.mock("@/hooks/useReactQueryFocus", () => ({
  useReactQueryFocus: () => undefined,
}));

describe("RootLayout e ScreenTracker", () => {
  it.each(["idle", "validating"] as const)(
    "com status %s o tracker não é montado",
    async (status) => {
      useSessionStore.setState({ status });
      await render(<RootLayout />);

      expect(screen.getByText("session-boot")).toBeOnTheScreen();
      expect(screen.queryByText("screen-tracker")).not.toBeOnTheScreen();
    },
  );

  it.each(["authenticated", "unauthenticated"] as const)(
    "com status %s o tracker é montado junto do Stack",
    async (status) => {
      useSessionStore.setState({ status });
      await render(<RootLayout />);

      expect(screen.getByText("screen-tracker")).toBeOnTheScreen();
      expect(screen.queryByText("session-boot")).not.toBeOnTheScreen();
    },
  );
});
