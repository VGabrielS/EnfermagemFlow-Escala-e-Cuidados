export type AppRoute =
  | "aprazamento"
  | "leitos"
  | "pacientes"
  | "login"
  | "relatorios"
  | "equipe";

export type ProtectedRoute = Exclude<AppRoute, "login">;
