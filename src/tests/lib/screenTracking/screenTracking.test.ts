import { getScreenName, getScreenProperties } from "@/lib/screenTracking";

// Segmentos e params conferidos com o `useSegments`/`useGlobalSearchParams`
// reais do expo-router 56 (ver o teste do ScreenTracker, que usa o router real).
describe("getScreenName", () => {
  it.each([
    [["(app)"], "/"],
    [["(app)", "explore"], "/explore"],
    [["(app)", "profile"], "/profile"],
    [["(auth)", "login"], "/login"],
    [["(app)", "users", "[id]"], "/users/[id]"],
    [["(app)", "files", "[...path]"], "/files/[...path]"],
    [["+not-found"], "/+not-found"],
    [[], "/"],
  ])("%j vira %s", (segments, expected) => {
    expect(getScreenName(segments)).toBe(expected);
  });
});

describe("getScreenProperties", () => {
  it("leva só o valor do segmento dinâmico, sem query nem param fora da rota", () => {
    expect(
      getScreenProperties(["(app)", "users", "[id]"], {
        id: "42",
        tab: "posts",
        email: "fulano@example.com",
      }),
    ).toEqual({ id: "42" });
  });

  it("não envia o valor do catch-all, nem junto de um `[x]`", () => {
    expect(
      getScreenProperties(["(app)", "users", "[id]", "files", "[...path]"], {
        id: "42",
        path: ["documentos", "pessoal"],
      }),
    ).toEqual({ id: "42" });
  });

  it("rota sem segmento dinâmico não leva nada", () => {
    expect(getScreenProperties(["(app)", "explore"], { q: "busca" })).toEqual(
      {},
    );
  });

  it("não leva o caminho digitado na rota inexistente", () => {
    expect(
      getScreenProperties(["+not-found"], {
        "not-found": ["nao", "existe"],
        x: "1",
      }),
    ).toEqual({});
  });

  it.each(["password", "token", "Authorization", "CPF", "cnpj", "eMail"])(
    "descarta o segmento %s do denylist",
    (key) => {
      expect(
        getScreenProperties(["(app)", "users", "[id]", `[${key}]`], {
          id: "42",
          [key]: "valor-sensivel",
        }),
      ).toEqual({ id: "42" });
    },
  );

  it("não envia o catch-all mesmo com o valor em string", () => {
    expect(
      getScreenProperties(["(app)", "[...path]"], { path: "digitado" }),
    ).toEqual({});
  });

  it("segmento sem valor nos params não entra", () => {
    expect(getScreenProperties(["(app)", "users", "[id]"], {})).toEqual({});
  });
});
