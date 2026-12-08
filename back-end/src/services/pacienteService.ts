 import { query } from '../config/database.js';
  import { PacienteDTO, PacienteRow } from '../models/pacienteTipos.js';
  import { Uuid } from '../models/tipos.js';

  // Um paciente "completo": leito, ala, responsável, idade calculada e medicações.
  const SELECT_PACIENTE = `
    SELECT p.id, p.nome, p.data_nascimento,
           EXTRACT(YEAR FROM age(CURRENT_DATE, p.data_nascimento))::int AS idade,
           p.quadro_clinico, p.pontos_atencao,
           l.id AS leito_id, l.codigo AS leito,
           a.id AS ala_id, a.nome AS ala,
           e.id AS enfermeiro_id, e.nome AS enfermeiro,
           COALESCE(med.lista, '[]'::json) AS medicacoes
      FROM pacientes p
      LEFT JOIN leitos l      ON l.id = p.leito_id
      LEFT JOIN alas a        ON a.id = l.ala_id
      LEFT JOIN enfermeiros e ON e.id = p.enfermeiro_id
      LEFT JOIN LATERAL (
        SELECT json_agg(
                 json_build_object(
                   'id', m.id,
                   'nome', m.nome,
                   'horarios', ARRAY(
                     SELECT to_char(h.horario, 'HH24:MI')
                       FROM unnest(m.horarios) WITH ORDINALITY AS h(horario, ordem)
                      ORDER BY h.ordem
                   )
                 )
                 ORDER BY m.nome
               ) AS lista
          FROM medicacoes m
         WHERE m.paciente_id = p.id
      ) med ON true`;

  function paraPacienteDTO(linha: PacienteRow): PacienteDTO {
    return {
      id: linha.id,
      nome: linha.nome,
      data_nascimento: linha.data_nascimento,
      idade: linha.idade,
      quadro_clinico: linha.quadro_clinico,
      pontos_atencao: linha.pontos_atencao,
      leito: linha.leito_id && linha.leito ? { id: linha.leito_id, codigo: linha.leito } : null,
      ala: linha.ala_id && linha.ala ? { id: linha.ala_id, nome: linha.ala } : null,
      enfermeiro: linha.enfermeiro_id && linha.enfermeiro ? { id: linha.enfermeiro_id, nome: linha.enfermeiro } : null,
      medicacoes: linha.medicacoes,
    };
  }

  /** Pacientes sob responsabilidade do enfermeiro logado (pacientes.enfermeiro_id). */
  export async function listarPacientesDoEnfermeiro(enfermeiroId: Uuid): Promise<PacienteDTO[]> {
    const linhas = await query<PacienteRow>(
      `${SELECT_PACIENTE}
        WHERE p.enfermeiro_id = $1
        ORDER BY a.nome NULLS LAST, l.codigo NULLS LAST, p.nome`,
      [enfermeiroId],
    );
    return linhas.map(paraPacienteDTO);
  }