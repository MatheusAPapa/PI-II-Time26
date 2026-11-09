// Rafael Salazar Ahumada Comitre

import { consultar } from "./conexao";

export async function buscarDemandas(): Promise< Demanda[]> {
  const linhas = await consultar<any>(`
    SELECT ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
           PROJETO_ID, RESPONSAVEL_ID, DATA_CRIACAO, DATA_ATUALIZACAO,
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
    dataCriacao: l.DATA_CRIACAO.toISOString(),
    dataAtualizacao: l.DATA_ATUALIZACAO.toISOString(),
    prazo: l.PRAZO, // texto AAAA-MM-DD, ou null se não houver prazo
  }));
}