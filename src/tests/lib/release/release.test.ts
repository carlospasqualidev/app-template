import { getAppRelease } from "@/lib/release";

const mockUpdates: { updateId: string | null } = { updateId: null };
const mockConstants: { expoConfig: { version?: string } | null } = {
  expoConfig: { version: "1.0.0" },
};

jest.mock("expo-updates", () => ({
  get updateId() {
    return mockUpdates.updateId;
  },
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return mockConstants.expoConfig;
    },
  },
}));

describe("getAppRelease", () => {
  beforeEach(() => {
    mockUpdates.updateId = null;
    mockConstants.expoConfig = { version: "1.0.0" };
  });

  it("devolve a versão do app e updateId nulo quando não há update aplicado", () => {
    expect(getAppRelease()).toStrictEqual({
      appVersion: "1.0.0",
      updateId: null,
    });
  });

  it("devolve o id do update em execução", () => {
    mockUpdates.updateId = "3f1c2a9e-0b6d-4c1e-9a7f-5d2e8b4c6a10";

    expect(getAppRelease().updateId).toBe(
      "3f1c2a9e-0b6d-4c1e-9a7f-5d2e8b4c6a10",
    );
  });

  it("devolve a versão indefinida sem lançar quando o manifesto não existe", () => {
    mockConstants.expoConfig = null;

    expect(getAppRelease()).toStrictEqual({
      appVersion: undefined,
      updateId: null,
    });
  });
});
