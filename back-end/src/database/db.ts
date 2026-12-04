import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: 'back-end/.env' });

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});