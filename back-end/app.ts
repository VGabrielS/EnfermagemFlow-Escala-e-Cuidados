import express from "express"
import cors from "cors"

import Auth from "./src/Routes/Auth.js"

const app = express()

// Formato de resposta
app.use(express.json())

// Ligação ao front-end
app.use(cors({origin: "http://localhost:5173"}))

// Rotas
app.use("/auth", Auth)



export { app }
