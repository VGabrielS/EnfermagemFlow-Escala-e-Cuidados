export type AppRoute = "aprazamento" | "leitos" | "pacientes" | "login";

export type ProtectedRoute = Exclude<AppRoute, "login">;
