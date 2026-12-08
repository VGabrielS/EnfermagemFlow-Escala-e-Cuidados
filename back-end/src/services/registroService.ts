  import { query } from '../config/database.js';
  import { NovoRegistroInput, RegistroDTO, RegistroRow } from '../models/pacienteTipos.js';
  import { UsuarioToken, Uuid } from '../models/tipos.js';
  import { garantirExiste } from './referenciaService.js';

  const COLUNAS_REGISTRO = `r.id, r.paciente_id, r.tipo, r.texto, r.tarefa_id, r.created_at,
                            e.id AS autor_id, e.nome AS autor`;

  function paraRegistroDTO(linha: RegistroRow): RegistroDTO {
    return {
      id: linha.id,
      paciente_id: linha.paciente_id,
      tipo: linha.tipo,
      texto: linha.texto,
      autor: linha.autor_id && linha.autor ? { id: linha.autor_id, nome: linha.autor } : null,
      tarefa_id: linha.tarefa_id,
      created_at: linha.created_at.toISOString(),
    };
  }

  /** Histórico do paciente (evoluções, intercorrências, observações e cuidados concluídos), mais recente primeiro. */
  export async function listarRegistros(pacienteId: Uuid): Promise<RegistroDTO[]> {
    await garantirExiste('paciente', pacienteId, 404);

    const linhas = await query<RegistroRow>(
      `SELECT ${COLUNAS_REGISTRO}
         FROM registros r
         LEFT JOIN enfermeiros e ON e.id = r.autor_id
        WHERE r.paciente_id = $1
        ORDER BY r.created_at DESC, r.id`,
      [pacienteId],
    );
    return linhas.map(paraRegistroDTO);
  }

  /** Cria uma evolução ou intercorrência, com o enfermeiro logado como autor. */
  export async function criarRegistro(
    pacienteId: Uuid,
    dados: NovoRegistroInput,
    usuario: UsuarioToken,
  ): Promise<RegistroDTO> {
    await garantirExiste('paciente', pacienteId, 404);

    const [linha] = await query<RegistroRow>(
      `WITH r AS (
         INSERT INTO registros (paciente_id, tipo, texto, autor_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id, paciente_id, tipo, texto, tarefa_id, created_at, autor_id
       )
       SELECT ${COLUNAS_REGISTRO}
         FROM r
         LEFT JOIN enfermeiros e ON e.id = r.autor_id`,
      [pacienteId, dados.tipo, dados.texto, usuario.id],
    );
    return paraRegistroDTO(linha);
  }