// Rafael Salazar Ahumada Comitre

import { Demanda, Projeto, Usuario } from "./tipo";
import { consultar } from "./conexao";
import { oracleDisponível } from "../BD";


// Funções auxiliares para gerar datas relativas a hoje

//Devolve uma data no formato AAAA-MM-DD, somando "dias" a hoje.
function dataRelativa(dias: number): string {
  const data = new Date();
  data.setDate(data.getDate() + dias);

  const ano = data.getFullYear();
  // getMonth() começa em 0 (janeiro = 0), por isso somamos 1.
  // padStart(2, "0") garante dois dígitos: 3 -> "03".
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");

  return `${ano}-${mes}-${dia}`;
}

/*
 Devolve data e hora no formato ISO, de "dias" atrás (usado em criação e atualização das demandas). Ex.: dataHoraRelativa(-5) = 5 dias atrás.
*/
function dataHoraRelativa(dias: number): string {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  return data.toISOString();
}

// Projetos

export const projetos: Projeto[] = [
  { id: 1, nome: "Sistema de Acompanhamento de Demandas" },
  { id: 2, nome: "Portal do Aluno" },
  { id: 3, nome: "Aplicativo de Biblioteca" },
];

/*
  Vinculação usuário → projetos (quais projetos cada usuário pode ver/gerenciar).
  Não existe tabela PROJETO_USUARIO no banco ainda, então este mapa é usado como
  referência tanto em memória quanto como filtro pós-consulta no Oracle.
*/
export const projetosPorUsuario: Record<number, number[]> = {
  1: [1, 2, 3], // Ana (Administrador) - todos
  2: [1, 2],    // Bruno (Líder de Projeto)
  3: [1, 3],    // Carla (Líder de Projeto)
  4: [2],       // Diego (Membro da Equipe)
  5: [1],       // Elisa (Membro da Equipe)
};

/*
  Devolve os IDs dos projetos aos qual o usuário está vinculado.
  Administrador enxerga todos os projetos.
  Versão síncrona: usa apenas o mapa em memória (fallback).
*/
export function projetosDoUsuario(usuarioId: number, perfil: string): number[] {
  if (perfil === "Administrador") {
    return projetos.map((p) => p.id);
  }
  return projetosPorUsuario[usuarioId] ?? [];
}

/*
  Versão assíncrona: consulta o Oracle quando disponível, senão usa o mapa em memória.
  Requer a tabela PROJETO_USUARIO no banco (criada no seed_oracle.sql).
*/
export async function projetosDoUsuarioComBanco(usuarioId: number, perfil: string): Promise<number[]> {
  if (perfil === "Administrador") {
    if (oracleDisponível) {
      try {
        const linhas = await consultar<any>(`SELECT ID FROM PROJETOS`);
        return linhas.map((l: any) => Number(l.ID));
      } catch {
        // Fallback abaixo
      }
    }
    return projetos.map((p) => p.id);
  }

  if (oracleDisponível) {
    try {
      const linhas = await consultar<any>(`SELECT PROJETO_ID FROM PROJETO_USUARIO WHERE USUARIO_ID = ${usuarioId}`);
      if (linhas.length > 0) {
        return linhas.map((l: any) => Number(l.PROJETO_ID));
      }
      // Se não há vínculo na tabela, retorna vazio (usuário não vinculado a nenhum projeto)
      return [];
    } catch {
      // Fallback para memória abaixo
    }
  }

  return projetosPorUsuario[usuarioId] ?? [];
}


// Usuários

export const usuarios: Usuario[] = [
  {
    id: 1,
    nome: "Ana Souza",
    email: "ana.souza@pi2.com",
    senhaHash: "$2b$10$SSciI.3nYAwa9zaGlTjqfubf9PcNiwgUcmWXxZR94dPKFJbdIhgfa",
    perfil: "Administrador",
  },
  {
    id: 2,
    nome: "Bruno Lima",
    email: "bruno.lima@pi2.com",
    senhaHash: "$2b$10$GkhGH/uoZgkdJ8Hi7ztCpuN1/9LbKfj4B72Q7Jzuim8Ut.aF3LNuy",
    perfil: "Líder de Projeto",
  },
  {
    id: 3,
    nome: "Carla Mendes",
    email: "carla.mendes@pi2.com",
    senhaHash: "$2b$10$GkhGH/uoZgkdJ8Hi7ztCpuN1/9LbKfj4B72Q7Jzuim8Ut.aF3LNuy",
    perfil: "Líder de Projeto",
  },
  {
    id: 4,
    nome: "Diego Rocha",
    email: "diego.rocha@pi2.com",
    senhaHash: "$2b$10$wj98CFqRe2nI0US..AdLOOoR6IRtZkDIO.I/mRID.k1M0J3GTgurS",
    perfil: "Membro da Equipe",
  },
  {
    id: 5,
    nome: "Elisa Prado",
    email: "elisa.prado@pi2.com",
    senhaHash: "$2b$10$wj98CFqRe2nI0US..AdLOOoR6IRtZkDIO.I/mRID.k1M0J3GTgurS",
    perfil: "Membro da Equipe",
  },
];


// Demandas

// Em cada demanda:
// dataCriacao -> hoje menos X dias
// prazo -> hoje mais X dias (negativo = prazo já vencido)

export const demandas: Demanda[] = [
  {
    id: 1,
    titulo: "Criar tela de login com validação",
    descricao: "Desenvolver a tela de login com validação dos campos.",
    tipo: "Tarefa",
    prioridade: "Alta",
    status: "Concluída",
    projetoId: 1,
    responsavelId: 3,
    dataInicio: dataRelativa(-20),
    dataCriacao: dataHoraRelativa(-20),
    dataAtualizacao: dataHoraRelativa(-6),
    prazo: dataRelativa(-5),
  },
  {
    id: 2,
    titulo: "Corrigir erro ao salvar demanda",
    descricao: "Ao salvar uma demanda sem responsável o sistema trava.",
    tipo: "Defeito",
    prioridade: "Crítica",
    status: "Aberta",
    projetoId: 1,
    responsavelId: null,
    dataInicio: null,
    dataCriacao: dataHoraRelativa(-2),
    dataAtualizacao: dataHoraRelativa(-2),
    prazo: dataRelativa(2),
  },
  {
    id: 3,
    titulo: "Documentar as rotas da API",
    descricao: "Escrever a documentação das rotas GET e POST.",
    tipo: "Documentação",
    prioridade: "Baixa",
    status: "Aberta",
    projetoId: 2,
    responsavelId: 4,
    dataInicio: dataRelativa(-3),
    dataCriacao: dataHoraRelativa(-3),
    dataAtualizacao: dataHoraRelativa(-3),
    prazo: dataRelativa(10),
  },
  {
    id: 4,
    titulo: "Implementar filtros na listagem",
    descricao: "Permitir filtrar a listagem por status e prioridade.",
    tipo: "Melhoria",
    prioridade: "Média",
    status: "Em andamento",
    projetoId: 1,
    responsavelId: 5,
    dataInicio: dataRelativa(-7),
    dataCriacao: dataHoraRelativa(-7),
    dataAtualizacao: dataHoraRelativa(-1),
    prazo: dataRelativa(3),
  },
  {
    id: 5,
    titulo: "Falha de autenticação para o perfil Membro",
    descricao: "Membros da equipe não conseguem entrar no sistema.",
    tipo: "Defeito",
    prioridade: "Crítica",
    status: "Em andamento",
    projetoId: 2,
    responsavelId: 2,
    dataInicio: dataRelativa(-6),
    dataCriacao: dataHoraRelativa(-6),
    dataAtualizacao: dataHoraRelativa(-1),
    prazo: dataRelativa(1),
  },
];