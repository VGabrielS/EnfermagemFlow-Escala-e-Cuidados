import express from "express"
import cors from "cors"

import Auth from "./src/Routes/Auth.js"
import { autenticar } from "./src/middlewares/autenticador.js"

const app = express()

app.use(express.json()) // Formato de resposta
app.use(cors({origin: "http://localhost:5173"})) // Ligação ao front-end

app.use("/auth", Auth)
// Rotas
app.use(autenticar) // A partir daqui, exige login


export { app }
