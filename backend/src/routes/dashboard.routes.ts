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

  Os dados vêm do banco Oracle quando disponível, senão usam dados em memória.
*/

import { NextFunction, Request, Response, Router } from "express";
import { autenticar } from "../middleware/auth";
import { consultar } from "../data/conexao";
import { oracleDisponível } from "../BD";
import { demandas, projetos, usuarios, projetosDoUsuario, projetosDoUsuarioComBanco } from "../data/dados";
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

// Função de apoio: conta quantas demandas há para cada valor de um campo
function contarEmMemoria(
  lista: any[],
  campo: string,
  valoresPossiveis: readonly string[]
) {
  const contagem: Record<string, number> = {};
  valoresPossiveis.forEach((valor) => (contagem[valor] = 0));
  lista.forEach((item) => {
    const v = item[campo];
    if (contagem[v] !== undefined) contagem[v]++;
  });
  return contagem;
}

// Rota GET /dashboard (o prefixo "/dashboard" é colocado no index.ts)
// Requer autenticação: qualquer perfil logado pode ver o dashboard

router.get("/", autenticar, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const usuarioLogado = (req as any).usuario;
    const perfil = usuarioLogado?.perfil;
    const idUsuario = usuarioLogado?.id;

    // Calcula a lista de projetos permitidos para filtrar (exceto Admin)
    let projetosPermitidos: number[] = [];
    let filtroProjeto = "";

    // Monta um único WHERE com todas as condições, evitando WHERE duplicado.
    function condicoesSql(...condicoes: string[]): string {
      const validas = condicoes.filter(Boolean);
      return validas.length ? `WHERE ${validas.join(" AND ")}` : "";
    }

    if (perfil !== "Administrador" && idUsuario !== undefined) {
      if (oracleDisponível) {
        projetosPermitidos = await projetosDoUsuarioComBanco(idUsuario, perfil);
        if (projetosPermitidos.length > 0) {
          filtroProjeto = `PROJETO_ID IN (${projetosPermitidos.join(",")})`;
        } else {
          // Usuário não vinculado a nenhum projeto: dashboard vazio
          res.json({
            total: 0,
            porStatus: Object.fromEntries(STATUS_VALIDOS.map((s) => [s, 0])),
            porPrioridade: Object.fromEntries(PRIORIDADES_VALIDAS.map((p) => [p, 0])),
            porTipo: Object.fromEntries(TIPOS_VALIDOS.map((t) => [t, 0])),
            criticasEmAberto: { quantidade: 0, demandas: [] },
            proximasDoPrazo: { quantidade: 0, demandas: [] },
            criterios: {
              emAberto: `Demandas com status "${STATUS_EM_ABERTO}" (nada aconteceu com elas ainda).`,
              proximasDoPrazo: `Demandas não concluídas e não canceladas, com prazo entre hoje e ${DIAS_PROXIMO_DO_PRAZO} dias à frente.`,
            },
          });
          return;
        }
      } else {
        projetosPermitidos = projetosDoUsuario(idUsuario, perfil);
      }
    }

    if (oracleDisponível) {
      try {
        // --- Usa o banco Oracle ---
        // 1) Total de demandas
        const totalLinhas = await consultar<any>(`SELECT COUNT(*) AS TOTAL FROM DEMANDAS ${condicoesSql(filtroProjeto)}`);
        const total = totalLinhas[0]?.TOTAL || 0;

        // 2) Contagem por status
        const porStatus: Record<string, number> = {};
        STATUS_VALIDOS.forEach((status) => {
          porStatus[status] = 0;
        });
        const linhasStatus = await consultar<any>(`
          SELECT STATUS, COUNT(*) AS QTD
            FROM DEMANDAS ${condicoesSql(filtroProjeto)}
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
            FROM DEMANDAS ${condicoesSql(filtroProjeto)}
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
            FROM DEMANDAS ${condicoesSql(filtroProjeto)}
           GROUP BY TIPO`);
        linhasTipo.forEach((l: any) => {
          if (porTipo[l.TIPO] !== undefined) {
            porTipo[l.TIPO] = l.QTD;
          }
        });

        // 5) Críticas em aberto
        const criticasLinhas = await consultar<any>(`
          SELECT ID, TITULO, TIPO, PRIORIDADE, STATUS, PROJETO_ID, RESPONSAVEL_ID,
                 TO_CHAR(PRAZO, 'YYYY-MM-DD') AS PRAZO
            FROM DEMANDAS ${condicoesSql(
              filtroProjeto,
              "PRIORIDADE = 'Crítica'",
              "STATUS = 'Aberta'"
            )}`);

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
          SELECT ID, TITULO, TIPO, PRIORIDADE, STATUS, PROJETO_ID, RESPONSAVEL_ID,
                 TO_CHAR(PRAZO, 'YYYY-MM-DD') AS PRAZO
            FROM DEMANDAS ${condicoesSql(
              filtroProjeto,
              "PRAZO IS NOT NULL",
              "STATUS NOT IN ('Concluída', 'Cancelada')",
              "PRAZO >= TRUNC(SYSDATE)",
              `PRAZO <= TRUNC(SYSDATE) + ${DIAS_PROXIMO_DO_PRAZO}`
            )}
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

        res.json({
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
        return; // Sai aqui se Oracle funcionou
      } catch (erroOracle) {
        console.error("Oracle falhou, usando dados em memória:", erroOracle);
        // Continua para o fallback abaixo
      }
    }

    // --- Fallback: usa dados em memória ---
    let demandaLista = demandas;

    // Aplica filtro de perfil (exceto Admin)
    if (perfil !== "Administrador" && idUsuario !== undefined) {
      demandaLista = demandaLista.filter((d) => projetosPermitidos.includes(d.projetoId));
    }

    const total = demandaLista.length;

    const porStatus = contarEmMemoria(demandaLista, "status", STATUS_VALIDOS);
    const porPrioridade = contarEmMemoria(demandaLista, "prioridade", PRIORIDADES_VALIDAS);
    const porTipo = contarEmMemoria(demandaLista, "tipo", TIPOS_VALIDOS);

    const criticasEmAbertoLista = demandaLista
      .filter((d) => d.prioridade === "Crítica" && d.status === STATUS_EM_ABERTO)
      .map((d) => ({
        id: d.id,
        titulo: d.titulo,
        tipo: d.tipo,
        prioridade: d.prioridade,
        status: d.status,
        projeto: projetos.find((p) => p.id === d.projetoId)?.nome ?? null,
        responsavel: usuarios.find((u) => u.id === d.responsavelId)?.nome ?? null,
        prazo: d.prazo,
      }));

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const proximasDoPrazoLista = demandaLista
      .filter((d) => d.prazo !== null && d.status !== "Concluída" && d.status !== "Cancelada")
      .map((d) => {
        const prazoDate = new Date(d.prazo as string);
        const diasRestantes = Math.round((prazoDate.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
        return { ...d, diasRestantes };
      })
      .filter((d) => d.diasRestantes >= 0 && d.diasRestantes <= DIAS_PROXIMO_DO_PRAZO)
      .sort((a, b) => a.diasRestantes - b.diasRestantes)
      .map((d) => ({
        id: d.id,
        titulo: d.titulo,
        tipo: d.tipo,
        prioridade: d.prioridade,
        status: d.status,
        projeto: projetos.find((p) => p.id === d.projetoId)?.nome ?? null,
        responsavel: usuarios.find((u) => u.id === d.responsavelId)?.nome ?? null,
        prazo: d.prazo,
        diasRestantes: d.diasRestantes,
      }));

    res.json({
      total,
      porStatus,
      porPrioridade,
      porTipo,
      criticasEmAberto: { quantidade: criticasEmAbertoLista.length, demandas: criticasEmAbertoLista },
      proximasDoPrazo: { quantidade: proximasDoPrazoLista.length, demandas: proximasDoPrazoLista },
      criterios: {
        emAberto: `Demandas com status "${STATUS_EM_ABERTO}" (nada aconteceu com elas ainda).`,
        proximasDoPrazo: `Demandas não concluídas e não canceladas, com prazo entre hoje e ${DIAS_PROXIMO_DO_PRAZO} dias à frente.`,
      },
    });
  } catch (erro) {
    next(erro);
  }
});

export default router;