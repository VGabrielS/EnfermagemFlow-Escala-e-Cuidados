import { env } from "./src/config/env.js" // primeiro: carrega o .env e ajusta o fuso (TZ)
import { testarConexao } from "./src/config/database.js"
import { app } from "./app.js"

async function iniciar(): Promise<void> {
  try {
    await testarConexao()
  } catch (erro) {
    console.error("[database] Não foi possível conectar ao PostgreSQL:", (erro as Error).message)
    process.exit(1)
  }
  app.listen(env.port, () => console.log(`API rodando em http://localhost:${env.port}`))
}

void iniciar()