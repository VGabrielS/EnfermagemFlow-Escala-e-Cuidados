import { app } from "./app.js";
import { pool } from "./src/database/db.js";

const PORT = 3333;

app.listen(PORT, () => {
  console.log(`Serve is running on port ${PORT}`);
});
