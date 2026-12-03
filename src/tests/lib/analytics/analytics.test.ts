import {
  ANALYTICS_EVENTS,
  ANALYTICS_PLATFORMS,
  FORBIDDEN_PROPERTY_KEYS,
} from "@/lib/analytics";

// Valores literais iguais nos templates server, web e app: mudar aqui exige mudar nos três.
describe("analytics vocabulary", () => {
  it("mantém os nomes e valores dos eventos", () => {
    expect(ANALYTICS_EVENTS).toStrictEqual({
      USER_SIGNED_IN: "user_signed_in",
      USER_SIGNED_OUT: "user_signed_out",
      USER_REGISTERED: "user_registered",
      JOB_EXECUTED: "job_executed",
    });
  });

  it("não define eventos reservados do PostHog", () => {
    for (const eventName of Object.values(ANALYTICS_EVENTS)) {
      expect(eventName.startsWith("$")).toBe(false);
    }
  });

  it("mantém as plataformas na ordem", () => {
    expect(ANALYTICS_PLATFORMS).toStrictEqual(["server", "web", "mobile"]);
  });

  it("mantém as chaves proibidas, na ordem e em minúsculas", () => {
    expect(FORBIDDEN_PROPERTY_KEYS).toStrictEqual([
      "password",
      "token",
      "authorization",
      "cpf",
      "cnpj",
      "email",
    ]);
  });
});
