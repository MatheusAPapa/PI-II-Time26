// Histórico de alterações em memória (fallback quando o Oracle não está disponível).

export interface RegistroHistorico {
  id: number;
  demandaId: number;
  usuarioId: number;
  campoAlterado: string;
  valorAnterior: string | null;
  valorNovo: string | null;
  dataHora: string;
}

export const historicoMemoria: RegistroHistorico[] = [];
