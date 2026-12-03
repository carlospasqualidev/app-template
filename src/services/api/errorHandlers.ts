import { toast } from "@/lib/toast";
import {
  hasResponseMessage,
  type ICatchHandler,
  type IThenHandler,
} from "@/services/api/types";

export const catchHandler = (err: ICatchHandler) => {
  const data = err.response?.data;

  if (hasResponseMessage(data)) {
    toast.error(data.message, { id: "errorToastId" });
    return;
  }

  if (err.response?.status) {
    toast.error(`Erro ${err.response.status}`, { id: "errorToastId" });
    return;
  }

  toast.error("Erro de comunicação", { id: "errorToastId" });
};

/**
 * Interceptor de sucesso. Se a resposta carrega `data.message`, exibe um toast
 * de sucesso automaticamente — pensado para confirmações de mutations
 * (criar/atualizar/excluir). Se a sua API anexa `message` em respostas de
 * listagem, ajuste o backend ou troque este interceptor por um opt-in por chamada.
 */
export const thenHandler = (res: IThenHandler) => {
  if (hasResponseMessage(res?.data)) {
    toast.success(res.data.message);
  }
};
