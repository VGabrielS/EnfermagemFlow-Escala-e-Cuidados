import { query } from '../config/database.js';
import { AlaRow } from '../models/tipos.js';

export async function listarAlas(): Promise<AlaRow[]> {
  return query<AlaRow>('SELECT id, nome FROM alas ORDER BY nome');
}
