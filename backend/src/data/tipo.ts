// Rafael Salazar Ahumada Comitre

// "as const" faz o TypeScript tratar o array como uma lista fixa de textos (e não como um array qualquer de strings).
// Isso permite criar os tipos abaixo a partir dela e evita erros de digitação.

/* Perfis de usuário previstos no sistema. */
export const PERFIS = [
  "Administrador",
  "Líder de Projeto",
  "Membro da Equipe",
] as const;

/* Tipos de demanda aceitos. */
export const TIPOS_VALIDOS = [
  "Tarefa",
  "Defeito",
  "Melhoria",
  "Documentação",
] as const;

/* Prioridades aceitas. */
export const PRIORIDADES_VALIDAS = [
  "Crítica",
  "Alta",
  "Média",
  "Baixa",
] as const;

/* Status possíveis de uma demanda. */
export const STATUS_VALIDOS = [
  "Aberta",
  "Em andamento",
  "Em revisão",
  "Concluída",
  "Cancelada",
] as const;

// Cria os "tipos" a partir das listas acima.
// Assim o TypeScript avisa se alguém tentar usar um status que não existe.
export type Perfil = (typeof PERFIS)[number];
export type TipoDemanda = (typeof TIPOS_VALIDOS)[number];
export type Prioridade = (typeof PRIORIDADES_VALIDAS)[number];
export type StatusDemanda = (typeof STATUS_VALIDOS)[number];

/* Um projeto cadastrado. */
export interface Projeto {
  id: number;
  nome: string;
}

/* Um usuário cadastrado. A senha fica apenas como hash bcrypt. */
export interface Usuario {
  id: number;
  nome: string;
  email: string;
  senhaHash: string;
  perfil: Perfil;
}

/* Uma demanda de desenvolvimento. */
export interface Demanda {
  id: number;
  titulo: string;
  descricao: string;
  tipo: TipoDemanda;
  prioridade: Prioridade;
  status: StatusDemanda;
  projetoId: number;
  /* Id do usuário responsável. Pode ser null: o responsável é opcional. */
  responsavelId: number | null;
  /* Data de início da demanda (opcional). */
  dataInicio: string | null;
  /* Data e hora de criação no formato ISO . */
  dataCriacao: string;
  /* Data e hora da última atualização, também em ISO. */
  dataAtualizacao: string;
  /* Prazo de finalização no formato AAAA-MM-DD. Pode ser null (sem prazo). */
  prazo: string | null;
}