
// Rafael Salazar Ahumada Comitre

import { Demanda, Projeto, Usuario } from "./tipo";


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


// Usuários

export const usuarios: Usuario[] = [
  {
    id: 1,
    nome: "Ana Souza",
    email: "ana.souza@pi2.com",
    senha: "admin123",
    perfil: "Administrador",
  },
  {
    id: 2,
    nome: "Bruno Lima",
    email: "bruno.lima@pi2.com",
    senha: "lider123",
    perfil: "Líder de Projeto",
  },
  {
    id: 3,
    nome: "Carla Mendes",
    email: "carla.mendes@pi2.com",
    senha: "lider123",
    perfil: "Líder de Projeto",
  },
  {
    id: 4,
    nome: "Diego Rocha",
    email: "diego.rocha@pi2.com",
    senha: "membro123",
    perfil: "Membro da Equipe",
  },
  {
    id: 5,
    nome: "Elisa Prado",
    email: "elisa.prado@pi2.com",
    senha: "membro123",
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
    dataCriacao: dataHoraRelativa(-20),
    dataAtualizacao: dataHoraRelativa(-6),
    prazo: dataRelativa(-5), // concluída, prazo no passado
  },
  {
    id: 2,
    titulo: "Corrigir erro ao salvar demanda",
    descricao: "Ao salvar uma demanda sem responsável o sistema trava.",
    tipo: "Defeito",
    prioridade: "Crítica",
    status: "Aberta",
    projetoId: 1,
    responsavelId: null, // sem responsável (permitido)
    dataCriacao: dataHoraRelativa(-2),
    dataAtualizacao: dataHoraRelativa(-2),
    prazo: dataRelativa(2), // crítica + aberta + próxima do prazo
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
    dataCriacao: dataHoraRelativa(-3),
    dataAtualizacao: dataHoraRelativa(-3),
    prazo: dataRelativa(10), // prazo distante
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
    dataCriacao: dataHoraRelativa(-7),
    dataAtualizacao: dataHoraRelativa(-1),
    prazo: dataRelativa(3), // vence exatamente daqui a 3 dias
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
    dataCriacao: dataHoraRelativa(-6),
    dataAtualizacao: dataHoraRelativa(-1),
    prazo: dataRelativa(1), // crítica, mas não está "Aberta"
  },
  {
    id: 6,
    titulo: "Revisar o layout do dashboard",
    descricao: "Conferir cores, espaçamentos e responsividade da tela.",
    tipo: "Tarefa",
    prioridade: "Média",
    status: "Em revisão",
    projetoId: 1,
    responsavelId: 3,
    dataCriacao: dataHoraRelativa(-5),
    dataAtualizacao: dataHoraRelativa(-1),
    prazo: dataRelativa(2),
  },
  {
    id: 7,
    titulo: "Erro de cálculo no relatório mensal",
    descricao: "O total do relatório não bate com a soma das demandas.",
    tipo: "Defeito",
    prioridade: "Crítica",
    status: "Aberta",
    projetoId: 3,
    responsavelId: 2,
    dataCriacao: dataHoraRelativa(-1),
    dataAtualizacao: dataHoraRelativa(-1),
    prazo: dataRelativa(20), // crítica + aberta, mas prazo distante
  },
  {
    id: 8,
    titulo: "Criar manual do usuário",
    descricao: "Escrever o manual com o passo a passo de cada tela.",
    tipo: "Documentação",
    prioridade: "Média",
    status: "Aberta",
    projetoId: 3,
    responsavelId: null,
    dataCriacao: dataHoraRelativa(-4),
    dataAtualizacao: dataHoraRelativa(-4),
    prazo: null, // sem prazo definido
  },
  {
    id: 9,
    titulo: "Melhorar o tempo de carregamento",
    descricao: "Reduzir o tempo de resposta da listagem de demandas.",
    tipo: "Melhoria",
    prioridade: "Alta",
    status: "Aberta",
    projetoId: 2,
    responsavelId: 4,
    dataCriacao: dataHoraRelativa(-2),
    dataAtualizacao: dataHoraRelativa(-2),
    prazo: dataRelativa(7),
  },
  {
    id: 10,
    titulo: "Atualizar as dependências do projeto",
    descricao: "Atualizar os pacotes do Node.js para versões estáveis.",
    tipo: "Tarefa",
    prioridade: "Baixa",
    status: "Concluída",
    projetoId: 2,
    responsavelId: 5,
    dataCriacao: dataHoraRelativa(-15),
    dataAtualizacao: dataHoraRelativa(-2),
    prazo: dataRelativa(1), // concluída: não deve aparecer em "próximas do prazo"
  },
  {
    id: 11,
    titulo: "Integrar com serviço de e-mail",
    descricao: "Enviar e-mail ao responsável quando a demanda for criada.",
    tipo: "Melhoria",
    prioridade: "Alta",
    status: "Cancelada",
    projetoId: 3,
    responsavelId: 2,
    dataCriacao: dataHoraRelativa(-10),
    dataAtualizacao: dataHoraRelativa(-4),
    prazo: dataRelativa(2), // cancelada: não deve aparecer em "próximas do prazo"
  },
  {
    id: 12,
    titulo: "Corrigir links quebrados no menu",
    descricao: "Alguns links do menu apontam para páginas inexistentes.",
    tipo: "Defeito",
    prioridade: "Alta",
    status: "Em andamento",
    projetoId: 1,
    responsavelId: 3,
    dataCriacao: dataHoraRelativa(-8),
    dataAtualizacao: dataHoraRelativa(-3),
    prazo: dataRelativa(-2), // prazo vencido: não é "próxima", já passou
  },
  {
    id: 13,
    titulo: "Padronizar mensagens de erro da API",
    descricao: "Todas as rotas devem responder erros no mesmo formato JSON.",
    tipo: "Tarefa",
    prioridade: "Alta",
    status: "Aberta",
    projetoId: 1,
    responsavelId: 5,
    dataCriacao: dataHoraRelativa(0),
    dataAtualizacao: dataHoraRelativa(0),
    prazo: dataRelativa(3), // aberta + vence em 3 dias
  },
  {
    id: 14,
    titulo: "Documentar o fluxo de comentários",
    descricao: "Descrever como os comentários são ligados a demanda e usuário.",
    tipo: "Documentação",
    prioridade: "Baixa",
    status: "Em revisão",
    projetoId: 2,
    responsavelId: 4,
    dataCriacao: dataHoraRelativa(-6),
    dataAtualizacao: dataHoraRelativa(-2),
    prazo: dataRelativa(15),
  },
  {
    id: 15,
    titulo: "Defeito crítico no cadastro de projetos",
    descricao: "Não é possível cadastrar projetos com nome acentuado.",
    tipo: "Defeito",
    prioridade: "Crítica",
    status: "Aberta",
    projetoId: 3,
    responsavelId: 3,
    dataCriacao: dataHoraRelativa(0),
    dataAtualizacao: dataHoraRelativa(0),
    prazo: dataRelativa(0), // vence hoje: ainda conta como próxima do prazo
  },
];