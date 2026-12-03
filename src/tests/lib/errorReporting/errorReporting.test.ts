import PostHog from "posthog-react-native";

import { reportScreenError } from "@/lib/errorReporting";

interface ExceptionEntry {
  type: string;
  value: string;
  stacktrace?: { frames: unknown[] };
}

interface SentEvent {
  event: string;
  properties: Record<string, unknown>;
}

const FAKE_NAME = "Fulano Ficticio";
const FAKE_EMAIL = "fulano.ficticio@example.com";

const sentEvents: SentEvent[] = [];
const mockClient: { current: PostHog | undefined } = { current: undefined };

jest.mock("@/lib/posthog", () => ({
  get posthog() {
    return mockClient.current;
  },
}));

/** SDK real; o `before_send` guarda o evento e o derruba, então nada sai para a rede. */
function createClient(disabled: boolean): PostHog {
  return new PostHog("phc_test_key", {
    host: "https://eu.i.posthog.com",
    disabled,
    flushAt: 1000,
    captureAppLifecycleEvents: false,
    before_send: (event) => {
      if (event) {
        sentEvents.push(event as unknown as SentEvent);
      }
      return null;
    },
  });
}

function getExceptionEvents(): SentEvent[] {
  return sentEvents.filter((event) => event.event === "$exception");
}

function getExceptionList(): ExceptionEntry[] {
  const [event] = getExceptionEvents();
  if (!event) {
    throw new Error("nenhum $exception chegou ao before_send");
  }
  return event.properties.$exception_list as ExceptionEntry[];
}

function createErrorWithPersonalData(): Error {
  const error = new TypeError(
    `Falha ao salvar ${FAKE_NAME}\n    at ${FAKE_EMAIL}`,
    { cause: new Error(`Authorization do usuário ${FAKE_EMAIL}`) },
  );
  Object.assign(error, {
    code: "ERR_NETWORK",
    user: { name: FAKE_NAME, email: FAKE_EMAIL },
  });
  return error;
}

beforeEach(() => {
  sentEvents.length = 0;
  mockClient.current = createClient(false);
});

describe("reportScreenError (SDK real)", () => {
  it("nenhum campo do $exception leva nome ou e-mail da mensagem, do cause ou do objeto", () => {
    reportScreenError(createErrorWithPersonalData(), "/explore");

    const events = getExceptionEvents();
    expect(events).toHaveLength(1);
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain(FAKE_NAME);
    expect(serialized).not.toContain(FAKE_EMAIL);
    expect(serialized).not.toContain("Falha ao salvar");
    expect(serialized).not.toContain("Authorization");
  });

  it("envia só nome, código e frames da pilha, sem a cadeia do cause", () => {
    reportScreenError(createErrorWithPersonalData(), "/explore");

    const exceptionList = getExceptionList();
    expect(exceptionList).toHaveLength(1);
    const [exception] = exceptionList;
    expect(exception?.type).toBe("TypeError");
    expect(exception?.value).toBe("ERR_NETWORK");
    expect(exception?.stacktrace?.frames.length).toBeGreaterThan(0);
    expect(getExceptionEvents()[0]?.properties.$screen_name).toBe("/explore");
  });

  it("repassa ao SDK só um Error novo e só o $screen_name", () => {
    const client = mockClient.current as PostHog;
    const captureException = jest.spyOn(client, "captureException");
    const original = createErrorWithPersonalData();

    reportScreenError(original, "/users/[id]");

    expect(captureException).toHaveBeenCalledTimes(1);
    const [sent, properties] = captureException.mock.calls[0] ?? [];
    expect(sent).toBeInstanceOf(Error);
    expect(sent).not.toBe(original);
    expect((sent as Error).cause).toBeUndefined();
    expect(Object.keys(sent as Error)).toEqual(["name"]);
    expect(properties).toStrictEqual({ $screen_name: "/users/[id]" });
  });

  it("sem código, a mensagem vai vazia", () => {
    reportScreenError(new Error(`Olá ${FAKE_NAME}`), "/");

    expect(getExceptionList()[0]?.value).toBe("");
    expect(JSON.stringify(getExceptionEvents())).not.toContain(FAKE_NAME);
  });

  it.each([
    ["código que não é string", 500],
    ["código com espaço", `ERR ${FAKE_EMAIL}`],
    ["código longo demais", "E".repeat(65)],
  ])("%s não entra na mensagem", (_case, code) => {
    reportScreenError(Object.assign(new Error("x"), { code }), "/");

    expect(getExceptionList()[0]?.value).toBe("");
  });

  it("nome que não é identificador simples vira Error", () => {
    const error = new Error("x");
    error.name = `Erro de ${FAKE_EMAIL}`;

    reportScreenError(error, "/");

    expect(getExceptionList()[0]?.type).toBe("Error");
    expect(JSON.stringify(getExceptionEvents())).not.toContain(FAKE_EMAIL);
  });

  it("mensagem de várias linhas trocada depois de lida a pilha: nada da mensagem antiga sai", () => {
    const error = new Error(`ok\n    at ${FAKE_EMAIL}`);
    expect(error.stack).toContain(FAKE_EMAIL);
    error.message = "trocada";

    reportScreenError(error, "/");

    const [exception] = getExceptionList();
    expect(exception?.stacktrace).toBeUndefined();
    expect(JSON.stringify(getExceptionEvents())).not.toContain(FAKE_EMAIL);
  });

  // O V8 do Jest só formata a pilha na primeira leitura. Lê-la antes de trocar
  // o name fixa o cabeçalho `Error: ...`, como numa engine que formata na criação.
  it("subclasse que troca o name depois do super() vai sem pilha", () => {
    class ProfileLoadError extends Error {
      constructor(message: string) {
        super(message);
        expect(this.stack).toContain(FAKE_EMAIL);
        this.name = "ProfileLoadError";
      }
    }
    const error = new ProfileLoadError(`ok\n    at ${FAKE_EMAIL}`);

    reportScreenError(error, "/");

    const [exception] = getExceptionList();
    expect(exception?.type).toBe("ProfileLoadError");
    expect(exception?.stacktrace).toBeUndefined();
    expect(JSON.stringify(getExceptionEvents())).not.toContain(FAKE_EMAIL);
  });

  it("mensagem de várias linhas intacta: só os frames reais, sem a linha falsa", () => {
    reportScreenError(new Error(`ok\n    at ${FAKE_EMAIL}`), "/");

    const [exception] = getExceptionList();
    expect(exception?.stacktrace?.frames.length).toBeGreaterThan(0);
    expect(JSON.stringify(getExceptionEvents())).not.toContain(FAKE_EMAIL);
  });

  it("mensagem cortada para um prefixo depois de lida a pilha: a linha falsa não sai e os frames reais saem", () => {
    const error = new Error(`Falha\n    at ${FAKE_EMAIL}`);
    expect(error.stack).toContain(FAKE_EMAIL);
    error.message = error.message.split("\n")[0] ?? "";

    reportScreenError(error, "/");

    const [exception] = getExceptionList();
    expect(exception?.stacktrace?.frames.length).toBeGreaterThan(0);
    expect(JSON.stringify(getExceptionEvents())).not.toContain(FAKE_EMAIL);
  });

  it("mantém frames no formato do Hermes e do V8 e descarta a linha que não é frame", () => {
    const captureException = jest.spyOn(
      mockClient.current as PostHog,
      "captureException",
    );
    const hermesFrames = [
      "    at render (address at index.android.bundle:1:2345)",
      "    at anonymous (native)",
      "    at http://10.0.2.2:8081/index.bundle?platform=android:12:34",
      "    at Object.worker (D:\\app\\node_modules\\runner.js:106:12)",
    ];
    const error = new Error("Falha");
    error.stack = [
      "Error: Falha",
      `    at ${FAKE_EMAIL}`,
      ...hermesFrames,
      `    at ${FAKE_NAME} (rua 1)`,
    ].join("\n");

    reportScreenError(error, "/");

    const [sent] = captureException.mock.calls[0] ?? [];
    expect((sent as Error).stack).toBe(hermesFrames.join("\n"));
  });

  it.each([
    ["string", `Falha de ${FAKE_EMAIL}`],
    ["objeto", { name: FAKE_NAME, email: FAKE_EMAIL }],
  ])(
    "valor lançado do tipo %s vira Error genérico, sem mensagem nem pilha",
    (_type, thrown) => {
      reportScreenError(thrown, "/");

      const [exception] = getExceptionList();
      expect(exception?.type).toBe("Error");
      expect(exception?.value).toBe("");
      expect(exception?.stacktrace).toBeUndefined();
      const serialized = JSON.stringify(getExceptionEvents());
      expect(serialized).not.toContain(FAKE_NAME);
      expect(serialized).not.toContain(FAKE_EMAIL);
    },
  );

  it("cliente desligado não lança e não envia nada", () => {
    mockClient.current = createClient(true);

    expect(() =>
      reportScreenError(createErrorWithPersonalData(), "/explore"),
    ).not.toThrow();
    expect(sentEvents).toEqual([]);
  });

  it("falha do reporte vira aviso sem o objeto de erro", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    jest
      .spyOn(mockClient.current as PostHog, "captureException")
      .mockImplementation(() => {
        throw new Error("offline");
      });

    expect(() =>
      reportScreenError(createErrorWithPersonalData(), "/explore"),
    ).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      "[analytics] Falha ao reportar o erro da tela.",
    );
    warn.mockRestore();
  });
});
