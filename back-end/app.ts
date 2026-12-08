import express from "express"
import cors from "cors"

import { env } from "./src/config/env.js"
import { query } from "./src/config/database.js"
import { autenticar } from "./src/middlewares/autenticador.js"
import { rotaNaoEncontrada, tratadorDeErros } from "./src/middlewares/tratadorDeErros.js"
import { rota } from "./src/utils/rota.js"

import Auth from "./src/Routes/Auth.js"
import alaRoutes from "./src/Routes/alaRoutes.js"
import tarefaRoutes from "./src/Routes/tarefaRoutes.js"
import plantaoRoutes from "./src/Routes/plantaoRoutes.js"
import pacienteRoutes from "./src/Routes/pacienteRoutes.js"
import enfermeiroRoutes from "./src/Routes/enfermeiroRoutes.js"
import relatorioRoutes from "./src/Routes/relatorioRoutes.js"

const app = express()

app.use(express.json())
app.use(cors({ origin: env.frontUrls })) // antes das rotas

// Teste de conexão com o banco (público)
app.get("/health", rota(async (_req, res) => {
  const [linha] = await query<{ agora: Date }>("SELECT now() AS agora")
  res.status(200).json({ ok: true, hora_banco: linha.agora })
}))

// Públicas
app.use("/auth", Auth)

// A partir daqui, exige login
app.use(autenticar)
app.use("/alas", alaRoutes)
app.use("/tarefas", tarefaRoutes)
app.use("/plantao", plantaoRoutes)
app.use("/pacientes", pacienteRoutes)
app.use("/enfermeiros", enfermeiroRoutes)
app.use("/relatorios", relatorioRoutes)


app.use(rotaNaoEncontrada)
app.use(tratadorDeErros) // sempre por último

export { app }