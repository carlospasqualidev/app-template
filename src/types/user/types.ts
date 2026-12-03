export interface IUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  /** Opcional: sessão gravada antes do campo existir volta sem ele. */
  companyId?: string;
}
