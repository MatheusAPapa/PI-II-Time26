/*
  Rafael Salazar Ahumada Comitre

  O que a rota devolve:
    - total de demandas;
    - quantidade de demandas por status, por prioridade e por tipo;
    - demandas CRÍTICAS EM ABERTO;
    - demandas PRÓXIMAS DO PRAZO de finalização.

  Critérios definidos pela equipe:
    "Em aberto":
      Demanda em que ainda não aconteceu nada: status "Aberta". Ou seja, ela
      não está em andamento, nem em revisão, nem concluída, nem cancelada.

    "Próxima do prazo":
      Demanda cujo prazo de finalização vence entre hoje e daqui a 3 dias
      Além disso:
        - demandas Concluídas e Canceladas são ignoradas (não há mais o que
          finalizar, então não faz sentido alertar sobre o prazo);
        - demandas sem prazo são ignoradas;
        - demandas com prazo já vencido (antes de hoje) são ignoradas, porque
          já passaram do prazo, não estão "próximas" dele.

  Os dados vêm do banco Oracle.
*/

import { NextFunction, Request, Response, Router } from "express";
import { autenticar } from "../middleware/auth";
import { consultar } from "../data/conexao";
import {
  PRIORIDADES_VALIDAS,
  STATUS_VALIDOS,
  TIPOS_VALIDOS,
} from "../data/tipo";

// Router: grupo de rotas que o index.ts "pluga" no endereço /dashboard.
const router = Router();

// Regras dos critérios (para mudar a regra, basta alterar aqui)
const DIAS_PROXIMO_DO_PRAZO = 3;
const STATUS_EM_ABERTO = "Aberta";

// Rota GET /dashboard (o prefixo "/dashboard" é colocado no index.ts)
// Requer autenticação: qualquer perfil logado pode ver o dashboard

router.get("/", autenticar, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const usuarioLogado = (req as any).usuario;
    const perfil = usuarioLogado?.perfil;
    const idUsuario = usuarioLogado?.id;

    // Calcula a lista de projetos permitidos para filtrar (exceto Admin)
    let filtroProjetoSql = "";
    if (perfil !== "Administrador" && idUsuario !== undefined) {
      // Busca projetos vinculados ao usuário na tabela PROJETO_USUARIO
      const projetosVinculados = await consultar<any>(
        `SELECT PROJETO_ID FROM PROJETO_USUARIO WHERE USUARIO_ID = :idUsuario`,
        { idUsuario }
      );

      if (projetosVinculados.length === 0) {
        // Usuário não vinculado a nenhum projeto: filtro que não retorna nada
        filtroProjetoSql = "WHERE 1 = 0";
      } else {
        const listaIds = projetosVinculados.map((p: any) => p.PROJETO_ID).join(",");
        filtroProjetoSql = `WHERE PROJETO_ID IN (${listaIds})`;
      }
    }

    // Usa o banco Oracle

    // 1) Total de demandas
    const totalLinhas = await consultar<any>(`SELECT COUNT(*) AS TOTAL FROM DEMANDAS ${filtroProjetoSql}`);
    const total = totalLinhas[0]?.TOTAL || 0;

    // 2) Contagem por status
    const porStatus: Record<string, number> = {};
    STATUS_VALIDOS.forEach((status) => {
      porStatus[status] = 0;
    });
    const linhasStatus = await consultar<any>(`
      SELECT STATUS, COUNT(*) AS QTD
        FROM DEMANDAS ${filtroProjetoSql}
       GROUP BY STATUS`);
    linhasStatus.forEach((l: any) => {
      if (porStatus[l.STATUS] !== undefined) {
        porStatus[l.STATUS] = l.QTD;
      }
    });

    // 3) Contagem por prioridade
    const porPrioridade: Record<string, number> = {};
    PRIORIDADES_VALIDAS.forEach((p) => {
      porPrioridade[p] = 0;
    });
    const linhasPrioridade = await consultar<any>(`
      SELECT PRIORIDADE, COUNT(*) AS QTD
        FROM DEMANDAS ${filtroProjetoSql}
       GROUP BY PRIORIDADE`);
    linhasPrioridade.forEach((l: any) => {
      if (porPrioridade[l.PRIORIDADE] !== undefined) {
        porPrioridade[l.PRIORIDADE] = l.QTD;
      }
    });

    // 4) Contagem por tipo
    const porTipo: Record<string, number> = {};
    TIPOS_VALIDOS.forEach((t) => {
      porTipo[t] = 0;
    });
    const linhasTipo = await consultar<any>(`
      SELECT TIPO, COUNT(*) AS QTD
        FROM DEMANDAS ${filtroProjetoSql}
       GROUP BY TIPO`);
    linhasTipo.forEach((l: any) => {
      if (porTipo[l.TIPO] !== undefined) {
        porTipo[l.TIPO] = l.QTD;
      }
    });

    // 5) Críticas em aberto
    const criticasLinhas = await consultar<any>(`
      SELECT ID, TITULO, PROJETO_ID, RESPONSAVEL_ID, PRAZO
        FROM DEMANDAS ${filtroProjetoSql}
       WHERE PRIORIDADE = 'Crítica'
         AND STATUS = 'Aberta'`);

    const projetosLinhas = await consultar<any>(`SELECT ID, NOME FROM PROJETOS`);
    const usuariosLinhas = await consultar<any>(`SELECT ID, NOME FROM USUARIOS`);

    const criticasEmAberto = criticasLinhas.map((d: any) => {
      const projeto = projetosLinhas.find((p: any) => p.ID === d.PROJETO_ID);
      const responsavel = usuariosLinhas.find((u: any) => u.ID === d.RESPONSAVEL_ID);
      return {
        id: d.ID,
        titulo: d.TITULO,
        tipo: d.TIPO,
        prioridade: d.PRIORIDADE,
        status: d.STATUS,
        projeto: projeto?.NOME ?? null,
        responsavel: responsavel?.NOME ?? null,
        prazo: d.PRAZO,
      };
    });

    // 6) Próximas do prazo
    const proximasLinhas = await consultar<any>(`
      SELECT ID, TITULO, PROJETO_ID, RESPONSAVEL_ID, PRAZO
        FROM DEMANDAS ${filtroProjetoSql}
       WHERE PRAZO IS NOT NULL
         AND STATUS NOT IN ('Concluída', 'Cancelada')
         AND PRAZO >= TRUNC(SYSDATE)
         AND PRAZO <= TRUNC(SYSDATE) + ${DIAS_PROXIMO_DO_PRAZO}
       ORDER BY PRAZO ASC`);

    const proximasDoPrazo = proximasLinhas.map((d: any) => {
      const projeto = projetosLinhas.find((p: any) => p.ID === d.PROJETO_ID);
      const responsavel = usuariosLinhas.find((u: any) => u.ID === d.RESPONSAVEL_ID);
      const hoje = new Date();
      hoje.setHours(0, 0, 0, 0);
      const prazoDate = new Date(d.PRAZO);
      const diasRestantes = Math.round((prazoDate.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
      return {
        id: d.ID,
        titulo: d.TITULO,
        tipo: d.TIPO,
        prioridade: d.PRIORIDADE,
        status: d.STATUS,
        projeto: projeto?.NOME ?? null,
        responsavel: responsavel?.NOME ?? null,
        prazo: d.PRAZO,
        diasRestantes,
      };
    });

    return res.json({
      total,
      porStatus,
      porPrioridade,
      porTipo,
      criticasEmAberto: { quantidade: criticasEmAberto.length, demandas: criticasEmAberto },
      proximasDoPrazo: { quantidade: proximasDoPrazo.length, demandas: proximasDoPrazo },
      criterios: {
        emAberto: `Demandas com status "${STATUS_EM_ABERTO}" (nada aconteceu com elas ainda).`,
        proximasDoPrazo: `Demandas não concluídas e não canceladas, com prazo entre hoje e ${DIAS_PROXIMO_DO_PRAZO} dias à frente.`,
      },
    });
  } catch (erro) {
    const mensagemErro = erro instanceof Error ? erro.message : String(erro);
    return res.status(500).json({ mensagem: "Erro ao carregar o dashboard.", detalhe: mensagemErro });
  }
});

export default router;
