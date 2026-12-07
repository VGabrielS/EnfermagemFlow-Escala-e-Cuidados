import { query } from '../config/database.js';
import { env } from '../config/env.js';
import { EscalaPlantao } from '../models/escalaplantao.js';
import { EscalaRow, UsuarioToken } from '../models/tipos.js';
import { exigirEscala } from './escalaService.js';
import { listarTarefasDoPlantao } from './tarefaService.js';

/** Dados do modal "Relatório final de turno". */
export async function gerarRelatorio(usuario: UsuarioToken) {
  const escala = await exigirEscala(usuario);
  const { inicio, fim } = EscalaPlantao.periodoDoTurno(escala.data, escala.turno, env.turnos);
  const agora = new Date();

  const tarefas = await listarTarefasDoPlantao(usuario.id, inicio, fim);
  const resumo = new EscalaPlantao(tarefas, { data: escala.data, turno: escala.turno, inicio, fim, alaId: escala.ala_id });

  // "Leitos de Enf. Ana Lima · 12A, 12B, 15": leitos dos pacientes sob responsabilidade dela.
  const leitos = await query<{ codigo: string }>(
    `SELECT l.codigo
       FROM pacientes p JOIN leitos l ON l.id = p.leito_id
      WHERE p.enfermeiro_id = $1
      ORDER BY l.codigo`,
    [usuario.id],
  );

  return {
    plantao: descreverPlantao(escala, inicio, fim),
    leitos: leitos.map((l) => l.codigo),
    indicadores: resumo.indicadores(agora),
    // "Pendências para a passagem de plantão": o que ficou em aberto, por prazo.
    pendencias: resumo.toDTOs(resumo.emAberto(), agora),
  };
}

export function descreverPlantao(escala: EscalaRow, inicio?: Date, fim?: Date) {
  const periodo = inicio && fim ? { inicio, fim } : EscalaPlantao.periodoDoTurno(escala.data, escala.turno, env.turnos);
  return {
    id: escala.id,
    data: escala.data,
    turno: escala.turno,
    ala: escala.ala,
    inicio: periodo.inicio,
    fim: periodo.fim,
    iniciado_em: escala.iniciado_em,
    encerrado_em: escala.encerrado_em,
  };
}
