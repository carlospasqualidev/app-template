import { posthog } from "@/lib/posthog";

const SIMPLE_IDENTIFIER = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
/**
 * Linha de frame do V8 e do Hermes: `at` e terminada em `:linha:coluna` (com ou
 * sem `)`) ou em `(native)`. Ex.: `at render (address at index.android.bundle:1:2345)`.
 */
const STACK_FRAME_LINE = /^\s*at .*(?::\d+:\d+\)?|\(native\))$/;

function getSafeName(error: Error): string {
  return SIMPLE_IDENTIFIER.test(error.name) ? error.name : "Error";
}

/** Só o `code` curto e de formato fixo (ex.: `ERR_NETWORK`); nunca a mensagem. */
function getSafeCode(error: Error): string {
  const code: unknown = "code" in error ? error.code : undefined;
  return typeof code === "string" && SIMPLE_IDENTIFIER.test(code) ? code : "";
}

/**
 * Só as linhas de frame da pilha, depois do cabeçalho `Nome: mensagem`. Se a
 * pilha não começa com o cabeçalho atual (mensagem ou nome trocados depois da
 * criação), não há como separar a mensagem antiga dos frames: a pilha vai vazia.
 */
function getStackFrames(error: Error): string {
  const header = error.message ? `${error.name}: ${error.message}` : error.name;
  const stack = error.stack ?? "";
  if (!stack.startsWith(header)) {
    return "";
  }
  return stack
    .slice(header.length)
    .split("\n")
    .filter((line) => STACK_FRAME_LINE.test(line))
    .join("\n");
}

/**
 * `Error` novo, sem dado do original além de nome, código e frames da pilha:
 * a mensagem, o `cause` e as demais propriedades podem carregar dado pessoal.
 * Valor lançado que não é `Error` vira `Error` genérico, sem mensagem nem pilha.
 */
function sanitizeError(error: unknown): Error {
  const sanitized = new Error(error instanceof Error ? getSafeCode(error) : "");
  sanitized.name = error instanceof Error ? getSafeName(error) : "Error";
  sanitized.stack = error instanceof Error ? getStackFrames(error) : "";
  return sanitized;
}

/**
 * Reporta ao PostHog o erro que derrubou a tela, saneado, com o nome da tela.
 * Cliente desligado vira no-op; falha do reporte vira aviso, sem lançar.
 */
export function reportScreenError(error: unknown, screenName: string): void {
  try {
    // Sem `syntheticException`, o SDK não põe no lugar de uma pilha vazia a
    // pilha de quem reporta.
    posthog.captureException(
      sanitizeError(error),
      { $screen_name: screenName },
      {
        mechanism: { handled: true, type: "generic" },
        syntheticException: null,
      },
    );
  } catch {
    console.warn("[analytics] Falha ao reportar o erro da tela.");
  }
}
