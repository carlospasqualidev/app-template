import type { IUser } from "@/types/user/types";

/**
 * Referência mutável e isolada do usuário autenticado, para leitura síncrona
 * fora do React sem importar o store de sessão (que importa serviços que, por
 * sua vez, dependem do cliente `api`).
 *
 * O store de sessão mantém esta referência sincronizada via `set`.
 */
let currentUser: IUser | null = null;

export const sessionUserRef = {
  set(user: IUser | null) {
    currentUser = user;
  },
  get(): IUser | null {
    return currentUser;
  },
};
