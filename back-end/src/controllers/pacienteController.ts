import { Request, Response } from "express";
import { usuarioLogado } from "../middlewares/autenticador.js";
import { listarPacientes } from "../services/pacienteService.js";
import { criarRegistro, listarRegistros } from "../services/registroService.js";
import { validarNovoRegistro } from "../validators/registroValidator.js";
import { validarId } from "../validators/tarefaValidator.js";
import { atualizarResponsavelPaciente } from "../services/pacienteService.js";
import { garantirAcessoPaciente } from "../services/acessoService.js";
import { validarAtualizacaoPaciente } from "../validators/pacienteValidator.js";

export async function getPacientes(req: Request, res: Response): Promise<void> {
  const usuario = usuarioLogado(res);
  const alaIdRaw = req.query.ala_id;
  const alaId =
    typeof alaIdRaw === "string" && alaIdRaw.trim() !== ""
      ? validarId(alaIdRaw.trim())
      : undefined;

  const pacientes = await listarPacientes(usuario, { alaId });
  res.status(200).json({ dados: pacientes });
}

export async function getRegistros(req: Request, res: Response): Promise<void> {
  const pacienteId = validarId(req.params.id);
  await garantirAcessoPaciente(usuarioLogado(res), pacienteId);
  const registros = await listarRegistros(pacienteId);
  res.status(200).json({ dados: registros });
}

export async function postRegistro(req: Request, res: Response): Promise<void> {
  const pacienteId = validarId(req.params.id);
  const dados = validarNovoRegistro(req.body);
  const usuario = usuarioLogado(res);
  await garantirAcessoPaciente(usuario, pacienteId);
  const registro = await criarRegistro(pacienteId, dados, usuario);
  res.status(201).json(registro);
}
export async function patchPaciente(
  req: Request,
  res: Response,
): Promise<void> {
  const pacienteId = validarId(req.params.id);
  const dados = validarAtualizacaoPaciente(req.body);
  const pacienteAtualizado = await atualizarResponsavelPaciente(
    pacienteId,
    dados,
  );
  res.status(200).json(pacienteAtualizado);
}
