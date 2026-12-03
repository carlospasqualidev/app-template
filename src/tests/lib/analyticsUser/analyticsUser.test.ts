import { ANALYTICS_EVENTS } from "@/lib/analytics";
import {
  captureUserEvent,
  identifyAnalyticsUser,
  resetAnalyticsUser,
} from "@/lib/analyticsUser";
import type { IUser } from "@/types/user/types";

const mockIdentify = jest.fn();
const mockReset = jest.fn();
const mockPostHogRegister = jest.fn(() => Promise.resolve());
const mockUnregister = jest.fn(() => Promise.resolve());
const mockCaptureAnalyticsEvent = jest.fn();
const mockRegister = jest.fn(() => Promise.resolve());
const mockGlobals: {
  app_platform: "mobile";
  app_name: string;
  app_environment?: string;
  app_version?: string;
  app_update_id: string | null;
} = {
  app_platform: "mobile",
  app_name: "App",
  app_environment: "Sandbox",
  app_version: "1.0.0 (42)",
  app_update_id: null,
};

jest.mock("@/lib/posthog", () => ({
  posthog: {
    identify: (...args: unknown[]) => mockIdentify(...args),
    reset: () => mockReset(),
    register: (...args: unknown[]) => mockPostHogRegister(...args),
    unregister: (...args: unknown[]) => mockUnregister(...args),
  },
  captureAnalyticsEvent: (...args: unknown[]) =>
    mockCaptureAnalyticsEvent(...args),
  getAnalyticsGlobalProperties: () => ({ ...mockGlobals }),
  registerAnalyticsGlobalProperties: () => mockRegister(),
}));

const baseUser: IUser = {
  id: "0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
  name: "Ana Souza",
  email: "ana.souza@example.com",
  image: null,
  companyId: "0190a1b2-c3d4-7e5f-8a9b-aaaaaaaaaaaa",
};

describe("analyticsUser", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGlobals.app_environment = "Sandbox";
    mockGlobals.app_version = "1.0.0 (42)";
  });

  describe("identifyAnalyticsUser", () => {
    it("identifica pelo id com is_internal e company_id", async () => {
      await identifyAnalyticsUser(baseUser);

      expect(mockIdentify).toHaveBeenCalledWith(baseUser.id, {
        is_internal: false,
        company_id: baseUser.companyId,
      });
      expect(mockPostHogRegister).toHaveBeenCalledWith({ is_internal: false });
      expect(mockPostHogRegister).toHaveBeenCalledWith({
        company_id: baseUser.companyId,
      });
      expect(mockUnregister).not.toHaveBeenCalled();
    });

    it("marca is_internal só no domínio da empresa, sem diferença de caixa", async () => {
      await identifyAnalyticsUser({
        ...baseUser,
        email: "Dev@AdaSoftwareHouse.com",
      });
      await identifyAnalyticsUser({
        ...baseUser,
        email: "dev@adasoftwarehouse.com.br",
      });
      await identifyAnalyticsUser({
        ...baseUser,
        email: "dev@mail.adasoftwarehouse.com",
      });

      const internalFlags = mockIdentify.mock.calls.map(
        ([, properties]: [string, { is_internal: boolean }]) =>
          properties.is_internal,
      );
      expect(internalFlags).toStrictEqual([true, false, false]);
    });

    it.each([undefined, ""])(
      "omite company_id quando é %p",
      async (companyId) => {
        await identifyAnalyticsUser({ ...baseUser, companyId });

        expect(mockIdentify).toHaveBeenCalledWith(baseUser.id, {
          is_internal: false,
        });
        expect(mockPostHogRegister).toHaveBeenCalledWith({
          is_internal: false,
        });
        expect(mockPostHogRegister).not.toHaveBeenCalledWith({
          company_id: expect.anything(),
        });
        expect(mockUnregister).toHaveBeenCalledWith("company_id");
      },
    );

    it("não envia nome nem e-mail", async () => {
      await identifyAnalyticsUser(baseUser);

      const serialized = JSON.stringify(mockIdentify.mock.calls);
      expect(serialized).not.toContain(baseUser.name);
      expect(serialized).not.toContain(baseUser.email);
    });
  });

  describe("captureUserEvent", () => {
    it("envia globais, is_internal e company_id, sem nome nem e-mail", () => {
      captureUserEvent(ANALYTICS_EVENTS.USER_SIGNED_IN, baseUser);

      expect(mockCaptureAnalyticsEvent).toHaveBeenCalledWith("user_signed_in", {
        app_platform: "mobile",
        app_name: "App",
        app_environment: "Sandbox",
        app_version: "1.0.0 (42)",
        is_internal: false,
        company_id: baseUser.companyId,
      });
      const serialized = JSON.stringify(mockCaptureAnalyticsEvent.mock.calls);
      expect(serialized).not.toContain(baseUser.name);
      expect(serialized).not.toContain(baseUser.email);
    });

    it("converte app_environment e app_version ausentes em vazio e omite company_id", () => {
      delete mockGlobals.app_environment;
      delete mockGlobals.app_version;

      captureUserEvent(ANALYTICS_EVENTS.USER_REGISTERED, {
        ...baseUser,
        companyId: undefined,
      });

      expect(mockCaptureAnalyticsEvent).toHaveBeenCalledWith(
        "user_registered",
        {
          app_platform: "mobile",
          app_name: "App",
          app_environment: "",
          app_version: "",
          is_internal: false,
        },
      );
    });
  });

  describe("resetAnalyticsUser", () => {
    it("faz reset e registra os globais de novo, nessa ordem", async () => {
      const calls: string[] = [];
      mockReset.mockImplementationOnce(() => calls.push("reset"));
      mockRegister.mockImplementationOnce(() => {
        calls.push("register");
        return Promise.resolve();
      });

      await resetAnalyticsUser();

      expect(calls).toStrictEqual(["reset", "register"]);
    });

    it("avisa e não lança quando o registro falha", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      mockRegister.mockImplementationOnce(() =>
        Promise.reject(new Error("falha")),
      );

      await expect(resetAnalyticsUser()).resolves.toBeUndefined();
      expect(warn).toHaveBeenCalledTimes(1);
      warn.mockRestore();
    });
  });
});
