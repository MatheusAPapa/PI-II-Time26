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

 Nesta etapa os dados vêm da memória (src/data/dados.ts), sem banco de dados.
 */

import { NextFunction, Request, Response, Router } from "express";
import { buscarDemandas, buscarProjetos, buscarUsuarios } from "../data/consultas";
import {
  Demanda,
  PRIORIDADES_VALIDAS,
  Projeto,
  STATUS_VALIDOS,
  TIPOS_VALIDOS,
  Usuario,
} from "../data/tipo";
 
// Router: grupo de rotas que o index.ts "pluga" no endereço /dashboard.
const router = Router();
 
// Regras dos critérios (para mudar a regra, basta alterar aqui)
const DIAS_PROXIMO_DO_PRAZO = 3;
const STATUS_EM_ABERTO = "Aberta";
const MS_POR_DIA = 1000 * 60 * 60 * 24; // milissegundos em um dia

// Funções de apoio
 
// Conta quantas demandas há para cada valor de um campo (status, prioridade ou tipo).
// Todos os valores possíveis começam em 0, para aparecerem na resposta mesmo sem nenhuma demanda; depois soma 1 para cada demanda encontrada.
function contar(
  demandas: Demanda[],
  campo: "status" | "prioridade" | "tipo",
  valoresPossiveis: readonly string[]
) {
  const contagem: Record<string, number> = {};
  valoresPossiveis.forEach((valor) => (contagem[valor] = 0));
  demandas.forEach((demanda) => contagem[demanda[campo]]++);
  return contagem;
}
 
// Versão resumida da demanda para a resposta: troca os ids de projeto e responsável pelos NOMES (ou null, se não houver) para a tela não precisar fazer outra consulta.
function resumir(demanda: Demanda, projetos: Projeto[], usuarios: Usuario[]) {
  return {
    id: demanda.id,
    titulo: demanda.titulo,
    tipo: demanda.tipo,
    prioridade: demanda.prioridade,
    status: demanda.status,
    projeto: projetos.find((p) => p.id === demanda.projetoId)?.nome ?? null,
    responsavel: usuarios.find((u) => u.id === demanda.responsavelId)?.nome ?? null,
    dataCriacao: demanda.dataCriacao,
    prazo: demanda.prazo,
  };
}
 
// Rota GET /dashboard (o prefixo "/dashboard" é colocado no index.ts)
 
router.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  // try/catch: se algo falhar, o erro vai para o tratador do index.ts, que responde 500 em JSON (a tela mostra no aviso vermelho).
  try {
    // 1) Busca os três conjuntos de dados ao mesmo tempo
    const [demandas, projetos, usuarios] = await Promise.all([
      buscarDemandas(),
      buscarProjetos(),
      buscarUsuarios(),
    ]);
 
    // 2) Críticas em aberto: prioridade Crítica E status Aberta
    const criticasEmAberto = demandas
      .filter((d) => d.prioridade === "Crítica" && d.status === STATUS_EM_ABERTO)
      .map((d) => resumir(d, projetos, usuarios));
 
    // 3) Próximas do prazo
    const hoje = new Date().toLocaleDateString("sv-SE");
 
    // Quantos dias faltam até o prazo. Date.parse converte as duas datas do mesmo jeito, então a diferença em milissegundos dividida por um dia dá o número exato de dias (0 = hoje, negativo = já venceu).
    const diasAte = (prazo: string) => (Date.parse(prazo) - Date.parse(hoje)) / MS_POR_DIA;
 
    const proximasDoPrazo = demandas
      // a) só as que têm prazo e ainda não foram concluídas nem canceladas
      .filter((d) => d.prazo !== null && d.status !== "Concluída" && d.status !== "Cancelada")
      // b) acrescenta quantos dias faltam (o "as string" informa ao TypeScript
      //    que, depois do filtro acima, o prazo não é null)
      .map((d) => ({ ...resumir(d, projetos, usuarios), diasRestantes: diasAte(d.prazo as string) }))
      // c) mantém só as que vencem entre hoje e daqui a 3 dias
      .filter((d) => d.diasRestantes >= 0 && d.diasRestantes <= DIAS_PROXIMO_DO_PRAZO)
      // d) da mais urgente para a menos urgente
      .sort((a, b) => a.diasRestantes - b.diasRestantes);
 
    // 4) Resposta em JSON (status 200 por padrão)
    res.json({
      total: demandas.length,
      porStatus: contar(demandas, "status", STATUS_VALIDOS),
      porPrioridade: contar(demandas, "prioridade", PRIORIDADES_VALIDAS),
      porTipo: contar(demandas, "tipo", TIPOS_VALIDOS),
      criticasEmAberto: { quantidade: criticasEmAberto.length, demandas: criticasEmAberto },
      proximasDoPrazo: { quantidade: proximasDoPrazo.length, demandas: proximasDoPrazo },
      // Os critérios vão na própria resposta, para facilitar a explicação.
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