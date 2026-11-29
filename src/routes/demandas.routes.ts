/*
  Gabriela Tomie Mauri Tajima

  O que a rota faz:
  - Esta rota do tipo GET (/demandas) é responsável por fornecer a listagem de todas as demandas cadastradas.
  - Ela retorna os dados estruturados em formato JSON utilizando o banco Oracle.
  - Traduz os identificadores numéricos de projetos e usuários para seus respectivos nomes legíveis via JOIN no SQL.
  - Permite filtrar os resultados por status, responsável ou termos de busca.
  - Valida login e perfil do usuário via sessão (middleware autenticar).
*/

import { Router, Request, Response } from "express";
import { autenticar } from "../middleware/auth";
import { consultar } from "../data/conexao";

// Inicializa o roteador do Express para as rotas de demandas
const router = Router();

// Configuração da rota GET 
router.get("/", autenticar, async (req: Request, res: Response) => {
  try {
    // Usuário já autenticado pelo middleware (disponível em req.usuario)
    const usuarioLogado = (req as any).usuario;
    const idUsuario = usuarioLogado.id;
    const perfil = usuarioLogado.perfil;

    // Constrói o filtro de projetos conforme o perfil do usuário
    let filtroProjetoSql = "";

    if (perfil !== "Administrador" && idUsuario !== undefined) {
      if (perfil === "Líder de Projeto") {
        // Líder vê apenas demandas de projetos aos quais está vinculado
        filtroProjetoSql = `
          AND D.PROJETO_ID IN (
            SELECT PU.PROJETO_ID FROM PROJETO_USUARIO PU WHERE PU.USUARIO_ID = :idUsuario
          )
        `;
      } else if (perfil === "Membro da Equipe") {
        // Membro vê demandas de projetos vinculados OU demandas onde é responsável
        filtroProjetoSql = `
          AND (
            D.PROJETO_ID IN (
              SELECT PU.PROJETO_ID FROM PROJETO_USUARIO PU WHERE PU.USUARIO_ID = :idUsuario
            )
            OR D.RESPONSAVEL_ID = :idUsuario
          )
        `;
      }
    }

    // Monta a consulta SQL com JOIN para trazer nomes legíveis
    const sql = `
      SELECT D.ID, D.TITULO, D.DESCRICAO, D.TIPO, D.PRIORIDADE, D.STATUS,
             D.PROJETO_ID, D.RESPONSAVEL_ID,
             TO_CHAR(D.DATA_CRIACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_CRIACAO,
             TO_CHAR(D.DATA_ATUALIZACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_ATUALIZACAO,
             TO_CHAR(D.PRAZO, 'YYYY-MM-DD') AS PRAZO,
             P.NOME AS PROJETO_NOME,
             U.NOME AS RESPONSAVEL_NOME
        FROM DEMANDAS D
        LEFT JOIN PROJETOS P ON D.PROJETO_ID = P.ID
        LEFT JOIN USUARIOS U ON D.RESPONSAVEL_ID = U.ID
       WHERE 1 = 1 ${filtroProjetoSql}
    `;

    const binds: any = {};
    if (perfil !== "Administrador" && idUsuario !== undefined) {
      binds.idUsuario = idUsuario;
    }

    const linhas = await consultar<any>(sql, binds);

    let listaDemandas = linhas.map((d: any) => ({
      id: d.ID,
      titulo: d.TITULO,
      descricao: d.DESCRICAO,
      tipo: d.TIPO,
      prioridade: d.PRIORIDADE,
      status: d.STATUS,
      projetoId: d.PROJETO_ID,
      responsavelId: d.RESPONSAVEL_ID,
      dataCriacao: d.DATA_CRIACAO,
      dataAtualizacao: d.DATA_ATUALIZACAO,
      prazo: d.PRAZO,
      projeto: d.PROJETO_NOME ?? "Não informado",
      responsavel: d.RESPONSAVEL_NOME ?? "Não atribuído",
    }));

    // Captura os parâmetros de filtro
    const { status, responsavel, busca } = req.query;

    // Aplica o filtro de status, caso tenha sido enviado
    if (status) {
      listaDemandas = listaDemandas.filter(
        (demanda) => demanda.status.toLowerCase() === String(status).toLowerCase()
      );
    }

    // Aplica o filtro de responsável, caso tenha sido enviado
    if (responsavel) {
      listaDemandas = listaDemandas.filter(
        (demanda) => demanda.responsavel.toLowerCase().includes(String(responsavel).toLowerCase())
      );
    }

    // Aplica o filtro de busca por texto
    if (busca) {
      const termoBusca = String(busca).toLowerCase();
      listaDemandas = listaDemandas.filter(
        (demanda) =>
          demanda.titulo.toLowerCase().includes(termoBusca) ||
          String(demanda.id).includes(termoBusca)
      );
    }

    // Aplica ordenação, caso tenha sido enviado
    const { ordenacao } = req.query;
    if (ordenacao) {
      const campoOrdenacao = String(ordenacao).toLowerCase();
      const pesosPrioridade: Record<string, number> = { crítica: 4, alta: 3, média: 2, baixa: 1 };
      const pesosStatus: Record<string, number> = { aberta: 5, "em andamento": 4, "em revisão": 3, concluída: 2, cancelada: 1 };

      listaDemandas.sort((a, b) => {
        if (campoOrdenacao === "prioridade") {
          return (pesosPrioridade[b.prioridade?.toLowerCase()] ?? 0) - (pesosPrioridade[a.prioridade?.toLowerCase()] ?? 0);
        }
        if (campoOrdenacao === "datacriacao" || campoOrdenacao === "data_criacao") {
          return new Date(a.dataCriacao).getTime() - new Date(b.dataCriacao).getTime();
        }
        if (campoOrdenacao === "prazo") {
          if (!a.prazo) return 1;
          if (!b.prazo) return -1;
          return new Date(a.prazo).getTime() - new Date(b.prazo).getTime();
        }
        if (campoOrdenacao === "status") {
          return (pesosStatus[b.status?.toLowerCase()] ?? 0) - (pesosStatus[a.status?.toLowerCase()] ?? 0);
        }
        return 0;
      });
    }

    // Retorna os dados em formato JSON
    return res.status(200).json({
      quantidade: listaDemandas.length,
      demandas: listaDemandas,
    });

  } catch (erroServidor) {
    console.error("Erro na rota GET /demandas:", erroServidor);
    const mensagemErro = erroServidor instanceof Error ? erroServidor.message : String(erroServidor);
    return res.status(500).json({ mensagem: "Erro ao processar a listagem de demandas.", detalhe: mensagemErro });
  }
});

export default router;