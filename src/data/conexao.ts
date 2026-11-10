// Rafael Salazar Ahumada Comitre

/*
  Helper opcional para consultas de leitura.

  Foi trazido da branch `dashboard` junto com a infraestrutura Oracle.
  As rotas do Aluno 4 (cadastroedição.routes.ts) usam `getConn()` direto,
  como no padrão da Aula 10; este arquivo fica disponível para as demais
  rotas que preferirem uma função pronta.
*/

// Lê o arquivo .env e coloca as variáveis em process.env
import "dotenv/config";
import oracledb from "oracledb";
import { getConn, oracleDisponivel } from "../BD";

// Executa um SELECT e devolve as linhas.
// Usa o pool de conexões do BD.ts para não abrir/fechar conexão a cada consulta.
export async function consultar<T>(
  sql: string,
  binds: oracledb.BindParameters = {}
): Promise<T[]> {
  if (!oracleDisponivel) {
    throw new Error("OracleDB não está disponível. Use dados em memória.");
  }

  // Pega uma conexão do pool do Oracle
  const conexao = await getConn();

  try {
    const resultado = await conexao.execute(sql, binds);
    // "rows" pode vir vazio/indefinido; nesse caso devolvemos uma lista vazia
    return (resultado.rows ?? []) as T[];
  } catch (erro) {
    console.error("Erro na consulta Oracle:", String(erro));
    console.error("SQL:", sql);
    throw erro;
  } finally {
    // Devolve a conexão para o pool.
    await conexao.close();
  }
}
