import * as SecureStore from "expo-secure-store";

import { sessionService } from "@/services/session/sessionService";

jest.mock("expo-secure-store", () => {
  const storage = new Map<string, string>();
  return {
    setItemAsync: jest.fn(async (key: string, value: string) => {
      storage.set(key, value);
    }),
    getItemAsync: jest.fn(async (key: string) => storage.get(key) ?? null),
    deleteItemAsync: jest.fn(async (key: string) => {
      storage.delete(key);
    }),
  };
});

const FAKE_COMPANY_ID = "fake-company";

describe("sessionService (modo fake)", () => {
  afterEach(async () => {
    await sessionService.signOut();
    jest.clearAllMocks();
  });

  it("signIn devolve o usuário com a empresa fixa e a mantém no validate", async () => {
    const { user } = await sessionService.signIn({
      email: "ana.souza@example.com",
      password: "Senha@123",
    });

    expect(user.companyId).toBe(FAKE_COMPANY_ID);
    await expect(sessionService.validate()).resolves.toStrictEqual({ user });
  });

  it("signUp devolve o usuário com a mesma empresa fixa e a mantém no validate", async () => {
    const { user } = await sessionService.signUp({
      name: "Bruno Lima",
      email: "bruno.lima@example.com",
      password: "Senha@123",
    });

    expect(user.companyId).toBe(FAKE_COMPANY_ID);
    await expect(sessionService.validate()).resolves.toStrictEqual({ user });
  });

  it("grava a empresa no usuário persistido da sessão fake", async () => {
    await sessionService.signIn({
      email: "carla.dias@example.com",
      password: "Senha@123",
    });

    const persisted = (SecureStore.setItemAsync as jest.Mock).mock.calls.find(
      ([key]: [string]) => key === "fake-session-user",
    );
    expect(JSON.parse(persisted?.[1] as string)).toMatchObject({
      companyId: FAKE_COMPANY_ID,
    });
  });
});
