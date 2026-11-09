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

import { Router, Request, Response } from "express";
import { demandas, projetos, usuarios } from "../data/dados";
import {
  Demanda,
  PRIORIDADES_VALIDAS,
  STATUS_VALIDOS,
  TIPOS_VALIDOS,
} from "../data/tipo";

// Um "Router" é um mini-aplicativo do Express que guarda um grupo de rotas.
const router = Router();

// Constantes dos critérios (para mudar a regra é só alterar aqui)

/* Quantos dias à frente uma demanda é considerada "próxima do prazo". */
const DIAS_PROXIMO_DO_PRAZO = 3;

/* Único status considerado "em aberto". */
const STATUS_EM_ABERTO = "Aberta";

/* Prioridade considerada crítica. */
const PRIORIDADE_CRITICA = "Crítica";

/* Quantidade de milissegundos em um dia (1000 ms * 60 s * 60 min * 24 h). */
const MS_POR_DIA = 1000 * 60 * 60 * 24;

// Funções auxiliares
/*
 Conta quantas demandas existem para cada valor possível de um campo.

 Parâmetros:
   valores -> a lista de todos os valores possíveis.
   obterValor -> uma função que diz qual campo da demanda deve ser contado.

 Primeiro todos os valores começam em 0. Isso garante que um status sem nenhuma demanda apareça com 0 na resposta, em vez de sumir.
 */
function contarPor<T extends string>(
  valores: readonly T[],
  obterValor: (demanda: Demanda) => T
): Record<T, number> {
  const contagem = {} as Record<T, number>;

  // 1) Zera o contador de cada valor possível.
  for (const valor of valores) {
    contagem[valor] = 0;
  }

  // 2) Percorre as demandas somando +1 no valor de cada uma.
  for (const demanda of demandas) {
    contagem[obterValor(demanda)] += 1;
  }

  return contagem;
}

/*
 Converte um texto "AAAA-MM-DD" em um objeto Date no horário local.
 */
function converterParaData(texto: string): Date {
  const [ano, mes, dia] = texto.split("-").map(Number);
  // O mês no JavaScript começa em 0 (janeiro = 0), por isso "mes - 1".
  return new Date(ano, mes - 1, dia);
}

/*
 Devolve "hoje" à meia-noite (00:00). Zerar a hora é importante: sem isso, uma demanda que vence hoje poderia ser considerada "vencida" só porque já passou das 10h, por exemplo.
 */
function obterHoje(): Date {
  const agora = new Date();
  return new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
}

/*
 Monta uma versão resumida da demanda para a resposta do dashboard.
 Troca os ids (projetoId, responsavelId) pelos nomes, para quem consome a API não precisar fazer outra consulta.
 */
function resumirDemanda(demanda: Demanda) {
  // find() procura o primeiro item da lista que atende à condição.
  const projeto = projetos.find((p) => p.id === demanda.projetoId);
  const responsavel = usuarios.find((u) => u.id === demanda.responsavelId);

  return {
    id: demanda.id,
    titulo: demanda.titulo,
    tipo: demanda.tipo,
    prioridade: demanda.prioridade,
    status: demanda.status,
    projeto: projeto ? projeto.nome : null,
    // Se não houver responsável (campo opcional), devolve null.
    responsavel: responsavel ? responsavel.nome : null,
    prazo: demanda.prazo,
  };
}

// Rota: GET /dashboard

router.get("/", (_req: Request, res: Response) => {
  // 1. Total de demandas
  const total = demandas.length;

  // 2. Contagens por status, prioridade e tipo
  const porStatus = contarPor(STATUS_VALIDOS, (d) => d.status);
  const porPrioridade = contarPor(PRIORIDADES_VALIDAS, (d) => d.prioridade);
  const porTipo = contarPor(TIPOS_VALIDOS, (d) => d.tipo);

  // 3. Demandas críticas em aberto 
  // filter() devolve só as demandas que passam no teste (prioridade Crítica E status Aberta). map() transforma cada uma na versão resumida.
  const criticasEmAberto = demandas
    .filter(
      (d) => d.prioridade === PRIORIDADE_CRITICA && d.status === STATUS_EM_ABERTO
    )
    .map(resumirDemanda);

  // 4. Demandas próximas do prazo
  const hoje = obterHoje();

  const proximasDoPrazo = demandas
    // Passo A: descarta o que não interessa (concluídas, canceladas, sem prazo).
    .filter(
      (d) =>
        d.status !== "Concluída" && d.status !== "Cancelada" && d.prazo !== null
    )
    // Passo B: calcula quantos dias faltam. O "as string" informa ao TypeScript que, depois do filtro acima, o prazo com certeza não é null.
    .map((d) => {
      const prazo = converterParaData(d.prazo as string);
      // Math.round arredonda para evitar diferenças de horário de verão.
      const diasRestantes = Math.round(
        (prazo.getTime() - hoje.getTime()) / MS_POR_DIA
      );
      return { demanda: d, diasRestantes };
    })
    // Passo C: mantém só as que vencem entre hoje (0) e daqui a 3 dias.
    // Dias negativos = prazo vencido (ignorado).
    .filter(
      (item) =>
        item.diasRestantes >= 0 && item.diasRestantes <= DIAS_PROXIMO_DO_PRAZO
    )
    // Passo D: ordena da mais urgente para a menos urgente.
    .sort((a, b) => a.diasRestantes - b.diasRestantes)
    // Passo E: monta o objeto final, acrescentando "diasRestantes".
    .map((item) => ({
      ...resumirDemanda(item.demanda),
      diasRestantes: item.diasRestantes,
    }));

  // 5. Resposta
  // res.json() envia a resposta em formato JSON. Como não definimos um status diferente, o Express usa 200 (OK) automaticamente.
  res.json({
    total,
    porStatus,
    porPrioridade,
    porTipo,
    criticasEmAberto: {
      quantidade: criticasEmAberto.length,
      demandas: criticasEmAberto,
    },
    proximasDoPrazo: {
      quantidade: proximasDoPrazo.length,
      demandas: proximasDoPrazo,
    },
    // Os critérios vão na própria resposta, para facilitar a explicação.
    criterios: {
      emAberto: `Demandas com status "${STATUS_EM_ABERTO}" (nada aconteceu com elas ainda).`,
      proximasDoPrazo: `Demandas não concluídas e não canceladas, com prazo entre hoje e ${DIAS_PROXIMO_DO_PRAZO} dias à frente.`,
    },
  });
});

export default router;