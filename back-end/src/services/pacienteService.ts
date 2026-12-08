import { query } from '../config/database.js';
import { PacienteDTO, PacienteRow } from '../models/pacienteTipos.js';
import { UsuarioToken, Uuid } from '../models/tipos.js';
import { garantirExiste } from './referenciaService.js';
import { AtualizarResponsavelPacienteInput } from '../validators/pacienteValidator.js';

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

export interface FiltroPacientes {
  alaId?: Uuid;
}

/**
 * Lista pacientes conforme o cargo do usuário autenticado:
 * - 'chefe': retorna todos os pacientes (ou da ala informada em alaId).
 * - 'enfermeiro': retorna apenas os pacientes atribuídos a ele (e da ala informada em alaId, se houver).
 */
export async function listarPacientes(
  usuario: UsuarioToken,
  filtros: FiltroPacientes = {},
): Promise<PacienteDTO[]> {
  const condicoes: string[] = [];
  const parametros: unknown[] = [];

  if (usuario.cargo !== 'chefe') {
    parametros.push(usuario.id);
    condicoes.push(`p.enfermeiro_id = $${parametros.length}`);
  }

  if (filtros.alaId) {
    parametros.push(filtros.alaId);
    condicoes.push(`l.ala_id = $${parametros.length}`);
  }

  const whereClause = condicoes.length > 0 ? `WHERE ${condicoes.join(' AND ')}` : '';

  const linhas = await query<PacienteRow>(
    `${SELECT_PACIENTE}
      ${whereClause}
      ORDER BY a.nome NULLS LAST, l.codigo NULLS LAST, p.nome`,
    parametros,
  );

  return linhas.map(paraPacienteDTO);
}
export async function atualizarResponsavelPaciente(
  pacienteId: Uuid,
  dados: AtualizarResponsavelPacienteInput,
): Promise<PacienteDTO> {
  await garantirExiste('paciente', pacienteId, 404);

  if (dados.enfermeiro_id !== null) {
    await garantirExiste('enfermeiro', dados.enfermeiro_id, 422);
  }

  await query(
    `UPDATE pacientes
        SET enfermeiro_id = $1
      WHERE id = $2`,
    [dados.enfermeiro_id, pacienteId],
  );

  const [linha] = await query<PacienteRow>(
    `${SELECT_PACIENTE}
      WHERE p.id = $1`,
    [pacienteId],
  );

  return paraPacienteDTO(linha);
}