import express from "express"
import Auth from "./src/Routes/Auth.js"

const app = express()

app.use(express.json())

app.use("/auth", Auth)

export { app }
