import { create } from "zustand";

import { ANALYTICS_EVENTS } from "@/lib/analytics";
import {
  captureUserEvent,
  identifyAnalyticsUser,
  resetAnalyticsUser,
} from "@/lib/analyticsUser";
import { sessionUserRef } from "@/services/api/sessionUserRef";
import { sessionService } from "@/services/session/sessionService";
import type { ISignInService, ISignUpService } from "@/services/session/types";
import type { IUser } from "@/types/user/types";

type SessionStatus =
  "idle" | "validating" | "authenticated" | "unauthenticated";

interface ISessionState {
  user: IUser | null;
  status: SessionStatus;
  isAuthenticating: boolean;
  validate: () => Promise<void>;
  signIn: (data: ISignInService) => Promise<void>;
  signUp: (data: ISignUpService) => Promise<void>;
  signOut: () => Promise<void>;
}

/**
 * Mantém o `sessionUserRef` (leitura síncrona fora do React) e a identidade do
 * PostHog em sincronia com o store. Único lugar que chama o `reset()`.
 */
async function syncUser(user: IUser | null): Promise<void> {
  sessionUserRef.set(user);
  if (user) {
    await identifyAnalyticsUser(user);
    return;
  }
  await resetAnalyticsUser();
}

export const useSessionStore = create<ISessionState>((set, get) => ({
  user: null,
  status: "idle",
  isAuthenticating: false,

  validate: async () => {
    set({ status: "validating" });
    try {
      const { user } = await sessionService.validate();
      await syncUser(user);
      set({ user, status: "authenticated" });
    } catch {
      await syncUser(null);
      set({ user: null, status: "unauthenticated" });
    }
  },

  signIn: async (data) => {
    set({ isAuthenticating: true });
    try {
      const { user } = await sessionService.signIn(data);
      await syncUser(user);
      captureUserEvent(ANALYTICS_EVENTS.USER_SIGNED_IN, user);
      set({ user, status: "authenticated" });
    } finally {
      set({ isAuthenticating: false });
    }
  },

  signUp: async (data) => {
    set({ isAuthenticating: true });
    try {
      const { user } = await sessionService.signUp(data);
      await syncUser(user);
      captureUserEvent(ANALYTICS_EVENTS.USER_REGISTERED, user);
      set({ user, status: "authenticated" });
    } finally {
      set({ isAuthenticating: false });
    }
  },

  signOut: async () => {
    const signedOutUser = get().user;
    // Se `sessionService.signOut()` lançar, o usuário segue no store, sem
    // `reset()` e sem `user_signed_out`: é o comportamento atual, não esquecimento.
    await sessionService.signOut();
    if (signedOutUser) {
      captureUserEvent(ANALYTICS_EVENTS.USER_SIGNED_OUT, signedOutUser);
    }
    await syncUser(null);
    set({ user: null, status: "unauthenticated" });
  },
}));
