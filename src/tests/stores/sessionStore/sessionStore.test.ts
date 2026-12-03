import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

import { sessionUserRef } from "@/services/api/sessionUserRef";
import { sessionService } from "@/services/session/sessionService";
import { useSessionStore } from "@/stores/sessionStore";
import type { IUser } from "@/types/user/types";

const callOrder: string[] = [];
const mockIdentify = jest.fn();
const mockReset = jest.fn(() => {
  callOrder.push("reset");
});
const mockRegister = jest.fn(() => {
  callOrder.push("register");
  return Promise.resolve();
});
const mockCaptureAnalyticsEvent = jest.fn(
  (event: string, _properties: Record<string, unknown>) => {
    callOrder.push(`capture:${event}`);
  },
);

jest.mock("@/lib/posthog", () => ({
  posthog: {
    identify: (...args: unknown[]) => mockIdentify(...args),
    reset: () => mockReset(),
    register: () => Promise.resolve(),
    unregister: () => Promise.resolve(),
  },
  captureAnalyticsEvent: (event: string, properties: Record<string, unknown>) =>
    mockCaptureAnalyticsEvent(event, properties),
  getAnalyticsGlobalProperties: () => ({
    app_platform: "mobile",
    app_name: "App",
    app_environment: "Sandbox",
    app_version: "1.0.0 (42)",
    app_update_id: null,
  }),
  registerAnalyticsGlobalProperties: () => mockRegister(),
}));

jest.mock("@/services/session/sessionService", () => ({
  sessionService: {
    signIn: jest.fn(),
    signUp: jest.fn(),
    validate: jest.fn(),
    signOut: jest.fn(),
  },
}));

jest.mock("@/lib/env", () => ({
  env: {
    EXPO_PUBLIC_API_URL: "https://api.example.com",
    EXPO_PUBLIC_PROJECT_NAME: "App",
  },
}));

jest.mock("@/lib/toast", () => ({
  toast: { error: jest.fn(), success: jest.fn() },
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(() => Promise.resolve(null)),
}));

const mockedSession = jest.mocked(sessionService);

const ana: IUser = {
  id: "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
  name: "Ana Souza",
  email: "ana.souza@example.com",
  image: null,
  companyId: "company-alfa",
};
const bruno: IUser = {
  id: "0190a1b2-c3d4-7e5f-8a9b-bbbbbbbbbbbb",
  name: "Bruno Lima",
  email: "bruno@adasoftwarehouse.com",
  image: null,
  companyId: "company-beta",
};

const signInData = { email: ana.email, password: "Senha@123" };
const signUpData = { name: ana.name, ...signInData };

function lastCapture(): [string, Record<string, unknown>] {
  const call = mockCaptureAnalyticsEvent.mock.calls.at(-1);
  if (!call) {
    throw new Error("nenhum evento capturado");
  }
  return call;
}

describe("sessionStore", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    callOrder.length = 0;
    sessionUserRef.set(null);
    useSessionStore.setState({
      user: null,
      status: "idle",
      isAuthenticating: false,
    });
  });

  describe("identify", () => {
    it("signIn identifica e emite user_signed_in depois do identify", async () => {
      mockedSession.signIn.mockResolvedValue({ user: ana });
      mockIdentify.mockImplementation(() => callOrder.push("identify"));

      await useSessionStore.getState().signIn(signInData);

      expect(mockIdentify).toHaveBeenCalledWith(ana.id, {
        is_internal: false,
        company_id: "company-alfa",
      });
      expect(callOrder).toStrictEqual(["identify", "capture:user_signed_in"]);
      expect(sessionUserRef.get()).toBe(ana);
    });

    it("signUp identifica e emite só user_registered", async () => {
      mockedSession.signUp.mockResolvedValue({ user: bruno });
      mockIdentify.mockImplementation(() => callOrder.push("identify"));

      await useSessionStore.getState().signUp(signUpData);

      expect(mockIdentify).toHaveBeenCalledWith(bruno.id, {
        is_internal: true,
        company_id: "company-beta",
      });
      expect(callOrder).toStrictEqual(["identify", "capture:user_registered"]);
    });

    it("validate identifica sem emitir evento", async () => {
      mockedSession.validate.mockResolvedValue({ user: ana });

      await useSessionStore.getState().validate();

      expect(mockIdentify).toHaveBeenCalledWith(ana.id, {
        is_internal: false,
        company_id: "company-alfa",
      });
      expect(mockCaptureAnalyticsEvent).not.toHaveBeenCalled();
      expect(mockReset).not.toHaveBeenCalled();
      expect(useSessionStore.getState().status).toBe("authenticated");
    });

    it("signIn que falha não identifica nem emite evento", async () => {
      mockedSession.signIn.mockRejectedValue(new Error("credenciais"));

      await expect(
        useSessionStore.getState().signIn(signInData),
      ).rejects.toThrow("credenciais");

      expect(mockIdentify).not.toHaveBeenCalled();
      expect(mockCaptureAnalyticsEvent).not.toHaveBeenCalled();
    });

    it("não envia nome nem e-mail em identify nem em evento", async () => {
      mockedSession.signIn.mockResolvedValue({ user: bruno });

      await useSessionStore.getState().signIn(signInData);

      const serialized = JSON.stringify([
        mockIdentify.mock.calls,
        mockCaptureAnalyticsEvent.mock.calls,
      ]);
      expect(serialized).not.toContain(bruno.name);
      expect(serialized).not.toContain(bruno.email);
    });
  });

  describe("reset", () => {
    it("M2: falha do validate no boot faz reset e registra os globais", async () => {
      mockedSession.validate.mockRejectedValue(new Error("sem sessão"));

      await useSessionStore.getState().validate();

      expect(callOrder).toStrictEqual(["reset", "register"]);
      expect(mockIdentify).not.toHaveBeenCalled();
      expect(useSessionStore.getState().status).toBe("unauthenticated");
    });

    it("M1: signOut emite user_signed_out antes do reset e do register, com o usuário que saiu", async () => {
      useSessionStore.setState({ user: ana, status: "authenticated" });
      mockedSession.signOut.mockResolvedValue(undefined);

      await useSessionStore.getState().signOut();

      expect(callOrder).toStrictEqual([
        "capture:user_signed_out",
        "reset",
        "register",
      ]);
      expect(lastCapture()[1]).toMatchObject({
        is_internal: false,
        company_id: "company-alfa",
      });
      expect(sessionUserRef.get()).toBeNull();
      expect(useSessionStore.getState().user).toBeNull();
    });

    it("signOut sem usuário no store faz reset mas não emite evento", async () => {
      mockedSession.signOut.mockResolvedValue(undefined);

      await useSessionStore.getState().signOut();

      expect(callOrder).toStrictEqual(["reset", "register"]);
    });

    it("signOut que falha mantém o usuário, sem reset nem evento", async () => {
      useSessionStore.setState({ user: ana, status: "authenticated" });
      mockedSession.signOut.mockRejectedValue(new Error("rede"));

      await expect(useSessionStore.getState().signOut()).rejects.toThrow(
        "rede",
      );

      expect(mockReset).not.toHaveBeenCalled();
      expect(mockCaptureAnalyticsEvent).not.toHaveBeenCalled();
      expect(useSessionStore.getState().user).toBe(ana);
    });
  });

  describe("M3: 401 em chamada HTTP", () => {
    it("rejeita sem identify nem reset e mantém o usuário no store", async () => {
      axios.defaults.adapter = (config: InternalAxiosRequestConfig) =>
        Promise.reject(
          new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, null, {
            status: 401,
            statusText: "Unauthorized",
            headers: {},
            config,
            data: {},
          }),
        );
      const { api } =
        jest.requireActual<typeof import("@/services/api/api")>(
          "@/services/api/api",
        );
      useSessionStore.setState({ user: ana, status: "authenticated" });
      sessionUserRef.set(ana);

      await expect(api.get("/users/me")).rejects.toMatchObject({
        response: { status: 401 },
      });

      expect(mockIdentify).not.toHaveBeenCalled();
      expect(mockReset).not.toHaveBeenCalled();
      expect(useSessionStore.getState().user).toBe(ana);
      expect(sessionUserRef.get()).toBe(ana);
    });
  });
});
