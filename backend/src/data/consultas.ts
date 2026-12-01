// Rafael Salazar Ahumada Comitre

import { consultar } from "./conexao";
import { Demanda, Projeto, Usuario } from "./tipo";

export async function buscarDemandas(): Promise< Demanda[]> {
  const linhas = await consultar<any>(`
    SELECT ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
           PROJETO_ID, RESPONSAVEL_ID, DATA_INICIO, DATA_CRIACAO, DATA_ATUALIZACAO,
           TO_CHAR(PRAZO, 'YYYY-MM-DD') AS PRAZO
      FROM DEMANDAS`);

  // O Oracle devolve colunas em MAIÚSCULAS: convertemos para o formato do tipos.ts
  return linhas.map((l) => ({
    id: l.ID,
    titulo: l.TITULO,
    descricao: l.DESCRICAO,
    tipo: l.TIPO,
    prioridade: l.PRIORIDADE,
    status: l.STATUS,
    projetoId: l.PROJETO_ID,
    responsavelId: l.RESPONSAVEL_ID,
    dataInicio: l.DATA_INICIO,
    dataCriacao: l.DATA_CRIACAO ? l.DATA_CRIACAO.toISOString() : "",
    dataAtualizacao: l.DATA_ATUALIZACAO ? l.DATA_ATUALIZACAO.toISOString() : "",
    prazo: l.PRAZO, // texto AAAA-MM-DD, ou null se não houver prazo
  }));
}

export async function buscarProjetos(): Promise<Projeto[]> {
  const linhas = await consultar<any>(`
    SELECT ID, NOME
      FROM PROJETOS`);

  return linhas.map((l) => ({
    id: l.ID,
    nome: l.NOME,
  }));
}

export async function buscarUsuarios(): Promise<Usuario[]> {
  const linhas = await consultar<any>(`
    SELECT ID, NOME, EMAIL, SENHA_HASH, PERFIL
      FROM USUARIOS`);

  return linhas.map((l) => ({
    id: l.ID,
    nome: l.NOME,
    email: l.EMAIL,
    senhaHash: l.SENHA_HASH,
    perfil: l.PERFIL,
  }));
}