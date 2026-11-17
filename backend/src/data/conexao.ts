// Rafael Salazar Ahumada Comitre

// Lê o arquivo .env e coloca as variáveis em process.env
import "dotenv/config";
import oracledb from "oracledb";
import { getConn, oracleDisponível } from "../BD";

// Faz cada linha do resultado vir como objeto { COLUNA: valor }, em vez de lista.
// Atenção: o Oracle devolve os nomes das colunas em MAIÚSCULAS (ex.: TITULO).
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// Executa um SELECT e devolve as linhas.
// Usa o pool de conexões do BD.ts para não abrir/fechar conexão a cada consulta.
export async function consultar<T>(
  sql: string,
  binds: oracledb.BindParameters = {}
): Promise<T[]> {
  if (!oracleDisponível) {
    throw new Error("OracleDB não está disponível. Use dados em memória.");
  }

  // Pega uma conexão do pool do Oracle
  const conexao = await getConn();

  try {
    // autoCommit garante que INSERT/UPDATE/DELETE persistam sem COMMIT manual (Aula 10).
    const resultado = await conexao.execute(sql, binds, { autoCommit: true });
    // "rows" pode vir vazio/indefinido; nesse caso devolvemos uma lista vazia
    return (resultado.rows ?? []) as T[];
  } catch (erro) {
    console.error("Erro na consulta Oracle:", String(erro));
    console.error("SQL:", sql);
    throw erro;
  } finally {
    // Libera a conexão de volta para o pool (não fecha totalmente)
    await conexao.release();
  }
}