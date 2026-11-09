/*
 Luis Gustavo Fortunato Filho

 Rotas do Aluno 4 (tela de Cadastro/Edição de Demanda):
   - POST /demandas  -> cadastro de uma nova demanda;
   - GET  /projetos  -> lista dos projetos pré-cadastrados.

 O que o POST /demandas faz:
   - recebe os dados da demanda no corpo (body) da requisição, em JSON;
   - valida TUDO no servidor (as validações do JavaScript da tela não
     bastam, pois alguém pode chamar a API sem passar pela tela);
   - define automaticamente status, data de criação e data da última
     atualização, ignorando o que vier na requisição;
   - devolve 201 com a demanda criada, ou 400 com mensagens claras.

 Campos do corpo do POST /demandas:
   Obrigatórios: titulo, descricao, tipo, prioridade, projetoId.
   Opcionais:    responsavelId (pode ficar em branco) e prazo (AAAA-MM-DD).

 Critérios definidos pela equipe:
   - tipo aceito: Tarefa, Defeito, Melhoria ou Documentação;
   - prioridade aceita: Crítica, Alta, Média ou Baixa;
   - o projeto informado precisa existir;
   - se houver responsável, o usuário precisa existir;
   - se houver prazo, precisa estar no formato AAAA-MM-DD e ser uma data real
     (ex.: 2026-02-31 é rejeitada).

 O que o GET /projetos faz:
   - devolve a lista de todos os projetos dos dados de teste, para a tela de
     cadastro preencher o campo "projeto".

 Nesta etapa os dados vêm da memória (src/data/dados.ts), sem banco de dados.
 A demanda criada é adicionada ao array e some quando o servidor reinicia.

 ATENÇÃO: as rotas abaixo já têm o caminho completo ("/demandas" e
 "/projetos"). Por isso, no index.ts este router deve ser registrado SEM
 prefixo:  app.use(cadastroDemandaRouter);
 */

import { Router, Request, Response } from "express";
import { demandas, projetos, usuarios } from "../data/dados";
import {
  Demanda,
  PRIORIDADES_VALIDAS,
  TIPOS_VALIDOS,
} from "../data/tipo";

// Um "Router" é um mini-aplicativo do Express que guarda um grupo de rotas.
const router = Router();

// Constantes dos critérios (para mudar a regra é só alterar aqui)

/* Todo cadastro novo começa com este status, não importa o que for enviado. */
const STATUS_INICIAL = "Aberta";

/* Formato aceito para o prazo: quatro dígitos, traço, dois, traço, dois. */
const FORMATO_PRAZO = /^\d{4}-\d{2}-\d{2}$/;

// Funções auxiliares

/*
 Confere se o valor é um texto com algum conteúdo.
 trim() tira os espaços das pontas, então "   " conta como vazio.
 */
function textoPreenchido(valor: unknown): valor is string {
  return typeof valor === "string" && valor.trim() !== "";
}

/*
 Diz se um campo opcional veio em branco (não enviado, null ou texto vazio).
 É usado para responsavelId e prazo, que podem ficar sem valor.
 */
function valorEmBranco(valor: unknown): boolean {
  return valor === undefined || valor === null || valor === "";
}

/*
 Confere se o texto é uma data real no formato "AAAA-MM-DD".
 Só o formato não basta: "2026-02-31" tem o formato certo, mas não existe.
 Por isso criamos o Date e conferimos se ele manteve o mesmo ano, mês e dia
 (o JavaScript "corrige" datas impossíveis, e a diferença denuncia o erro).
 */
function prazoValido(texto: unknown): boolean {
  if (typeof texto !== "string" || !FORMATO_PRAZO.test(texto)) {
    return false;
  }

  const [ano, mes, dia] = texto.split("-").map(Number);
  // O mês no JavaScript começa em 0 (janeiro = 0), por isso "mes - 1".
  const data = new Date(ano, mes - 1, dia);

  return (
    data.getFullYear() === ano &&
    data.getMonth() === mes - 1 &&
    data.getDate() === dia
  );
}

/*
 Devolve a data de hoje no formato "AAAA-MM-DD" (horário local),
 o mesmo formato usado no prazo. padStart completa com zero à esquerda
 (mês 3 vira "03").
 */
function obterDataHoje(): string {
  const agora = new Date();
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

/*
 Gera o id da nova demanda: o maior id que já existe + 1.
 Se ainda não houver nenhuma demanda, começa em 1.
 (Quando o banco de dados for integrado, ele gera o id sozinho.)
 */
function gerarProximoId(): number {
  let maior = 0;
  for (const demanda of demandas) {
    if (demanda.id > maior) {
      maior = demanda.id;
    }
  }
  return maior + 1;
}

// Rota: POST /demandas

router.post("/demandas", (req: Request, res: Response) => {
  // Se a requisição vier sem corpo, usamos um objeto vazio para não quebrar.
  const corpo = req.body ?? {};

  // Em vez de parar no primeiro erro, juntamos todos e devolvemos de uma vez.
  const erros: string[] = [];

  // 1. Campos obrigatórios de texto
  if (!textoPreenchido(corpo.titulo)) {
    erros.push('O campo "titulo" é obrigatório.');
  }

  if (!textoPreenchido(corpo.descricao)) {
    erros.push('O campo "descricao" é obrigatório.');
  }

  // 2. Tipo e prioridade (obrigatórios e só os valores permitidos)
  if (valorEmBranco(corpo.tipo)) {
    erros.push('O campo "tipo" é obrigatório.');
  } else if (!(TIPOS_VALIDOS as readonly string[]).includes(corpo.tipo)) {
    erros.push(
      `O tipo "${corpo.tipo}" é inválido. Valores aceitos: ${TIPOS_VALIDOS.join(", ")}.`
    );
  }

  if (valorEmBranco(corpo.prioridade)) {
    erros.push('O campo "prioridade" é obrigatório.');
  } else if (
    !(PRIORIDADES_VALIDAS as readonly string[]).includes(corpo.prioridade)
  ) {
    erros.push(
      `A prioridade "${corpo.prioridade}" é inválida. Valores aceitos: ${PRIORIDADES_VALIDAS.join(", ")}.`
    );
  }

  // 3. Projeto (obrigatório e precisa existir)
  // some() devolve true se algum item da lista atender à condição.
  if (valorEmBranco(corpo.projetoId)) {
    erros.push('O campo "projetoId" é obrigatório.');
  } else if (!projetos.some((p) => p.id === Number(corpo.projetoId))) {
    erros.push(`O projeto com id "${corpo.projetoId}" não existe.`);
  }

  // 4. Responsável (opcional; se vier, o usuário precisa existir)
  const temResponsavel = !valorEmBranco(corpo.responsavelId);

  if (temResponsavel && !usuarios.some((u) => u.id === Number(corpo.responsavelId))) {
    erros.push(`O responsável com id "${corpo.responsavelId}" não existe.`);
  }

  // 5. Prazo (opcional; se vier, precisa ser uma data válida AAAA-MM-DD)
  const temPrazo = !valorEmBranco(corpo.prazo);

  if (temPrazo && !prazoValido(corpo.prazo)) {
    erros.push(
      'O campo "prazo" deve estar no formato AAAA-MM-DD e ser uma data real (ex.: 2026-11-30).'
    );
  }

  // 6. Se houve qualquer erro, responde 400 e não cadastra nada
  if (erros.length > 0) {
    res.status(400).json({
      erro: "Dados inválidos.",
      detalhes: erros,
    });
    return;
  }

  // 7. Monta a nova demanda
  // Só os campos permitidos são copiados do corpo. Por isso, se alguém enviar
  // "status", "id" ou datas na requisição, esses valores são ignorados.
  const hoje = obterDataHoje();

  const novaDemanda: Demanda = {
    id: gerarProximoId(),
    titulo: corpo.titulo.trim(),
    descricao: corpo.descricao.trim(),
    tipo: corpo.tipo,
    prioridade: corpo.prioridade,
    status: STATUS_INICIAL,
    projetoId: Number(corpo.projetoId),
    responsavelId: temResponsavel ? Number(corpo.responsavelId) : null,
    dataCriacao: hoje,
    dataAtualizacao: hoje,
    prazo: temPrazo ? corpo.prazo : null,
  };

  // 8. Guarda em memória e responde
  demandas.push(novaDemanda);

  // 201 = "Created" (registro criado). Devolvemos a demanda completa.
  res.status(201).json(novaDemanda);
});

// Rota: GET /projetos

router.get("/projetos", (_req: Request, res: Response) => {
  // res.json() envia a resposta em formato JSON. Como não definimos um status
  // diferente, o Express usa 200 (OK) automaticamente.
  res.json(projetos);
});

export default router;