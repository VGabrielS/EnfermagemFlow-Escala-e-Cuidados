 import { query } from '../config/database.js';
  import { EnfermeiroResumo } from '../models/pacienteTipos.js';

  /** Lista para o select "responsável": só dados públicos, em ordem alfabética. */
  export async function listarEnfermeiros(): Promise<EnfermeiroResumo[]> {
    return query<EnfermeiroResumo>('SELECT id, nome, coren, cargo FROM enfermeiros ORDER BY nome');
  }