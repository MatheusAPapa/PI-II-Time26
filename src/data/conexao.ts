// Rafael Salazar Ahumada Comitre

// Lê o arquivo .env e coloca as variáveis em process.env
import "dotenv/config";
import oracledb from "oracledb";

// Faz cada linha do resultado vir como objeto { COLUNA: valor }, em vez de lista.
// Atenção: o Oracle devolve os nomes das colunas em MAIÚSCULAS (ex.: TITULO).
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// Executa um SELECT e devolve as linhas.
export async function consultar<T>(
  sql: string,
  binds: oracledb.BindParameters = {}
): Promise<T[]> {
  // Abre a conexão com o banco
  const conexao = await oracledb.getConnection({
    user: process.env.DB_USUARIO,
    password: process.env.DB_SENHA,
    connectString: process.env.DB_CONEXAO, // formato: servidor:porta/nome_do_servico
  });

  try {
    const resultado = await conexao.execute(sql, binds);
    // "rows" pode vir vazio/indefinido; nesse caso devolvemos uma lista vazia
    return (resultado.rows ?? []) as T[];
  } finally {
    // O "finally" roda sempre, mesmo se a consulta der erro: fecha a conexão para não deixar conexões abertas no banco.
    await conexao.close();
  }
}