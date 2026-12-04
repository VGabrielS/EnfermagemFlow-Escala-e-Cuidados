import { app } from "./app.js";
import { pool } from "./src/database/db.js";

const PORT = 3333;

app.listen(PORT, () => {
  console.log(`Serve is running on port ${PORT}`);
});


app.get('/health', async (_req, res) => {
  const { rows } = await pool.query('SELECT now()');
  res.json({ ok: true, hora_banco: rows[0].now });
});