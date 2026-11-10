/*
  Infraestrutura de conexão com o Oracle Database (padrão da Aula 10).

  Este arquivo já existia na branch `dashboard` (autor: Rafael Salazar Ahumada
  Comitre) e foi trazido para a branch `cadastro_edição_demanda` por
  Luis Gustavo Fortunato Filho para permitir que as rotas do Aluno 4
  (Cadastro/Edição de Demanda) leiam e gravem no banco.

  Funções:
    - initPool(): cria o pool de conexões uma única vez, na inicialização;
    - getConn():   devolve uma conexão do pool para a rota usar;
    - closePool(): encerra o pool quando o servidor é desligado.

  Se as variáveis do .env não existirem (ou o Oracle estiver fora do ar),
  `oracleDisponivel` fica false e as rotas usam os dados em memória.
*/

import oracledb from "oracledb";
import "dotenv/config";

// Lê as credenciais do banco a partir do arquivo .env (que não vai para o Git).
const {
  ORACLE_HOST,
  ORACLE_PORT,
  ORACLE_SERVICE,
  ORACLE_USER,
  ORACLE_PASSWORD,
} = process.env;

// Formato da string de conexão usada pelo driver: host:porta/serviço
const connectString = `${ORACLE_HOST}:${ORACLE_PORT}/${ORACLE_SERVICE}`;

// Faz cada linha do resultado vir como objeto { COLUNA: valor },
// em vez de uma lista de valores.
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// Indica se o pool foi inicializado com sucesso.
// Quando false, as rotas sabem que devem usar o fallback em memória.
export let oracleDisponivel = false;

// Cria o pool de conexões. É chamada uma única vez no index.ts.
export async function initPool(): Promise<void> {
  try {
    // Sem as credenciais não há como conectar; cai no fallback em memória.
    if (
      !ORACLE_HOST ||
      !ORACLE_PORT ||
      !ORACLE_SERVICE ||
      !ORACLE_USER ||
      !ORACLE_PASSWORD
    ) {
      throw new Error("Variáveis do Oracle ausentes no arquivo .env");
    }

    await oracledb.createPool({
      user: ORACLE_USER,
      password: ORACLE_PASSWORD,
      connectString,
      poolMin: 1,
      poolMax: 10,
      poolIncrement: 1,
    });

    oracleDisponivel = true;
    console.log("Pool do OracleDB conectado com sucesso.");
  } catch (erro) {
    oracleDisponivel = false;
    console.warn(
      "OracleDB indisponível. Usando dados em memória como fallback."
    );
    console.warn("Detalhe:", (erro as Error).message);
  }
}

// Obtém uma conexão do pool padrão (o mesmo criado em initPool).
export async function getConn(): Promise<oracledb.Connection> {
  return oracledb.getPool().getConnection();
}

// Encerra o pool quando o servidor é desligado (Ctrl+C ou SIGTERM).
export async function closePool(): Promise<void> {
  try {
    // O número 10 é o tempo máximo, em segundos, para drenar as conexões.
    await oracledb.getPool().close(10);
  } catch {
    // O pool pode não existir (modo fallback), então o erro é ignorado.
  }
}
