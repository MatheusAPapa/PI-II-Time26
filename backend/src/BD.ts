/*
  Matheus Augusto Papa Batista

  Configura e inicializa o pool de conexões com o OracleDB.
*/
import oracledb from "oracledb";
import "dotenv/config";

const { ORACLE_HOST, ORACLE_PORT, ORACLE_SERVICE, ORACLE_USER, ORACLE_PASSWORD } = process.env; //pega os dados do bd da env

const connectString = `${ORACLE_HOST}:${ORACLE_PORT}/${ORACLE_SERVICE}`; 

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

// Indica se o pool do Oracle foi inicializado com sucesso
// Se false, as rotas usam dados em memória como fallback
export let oracleDisponível = false;

export async function initPool() {
    try {
        await oracledb.createPool({
            user: ORACLE_USER,
            password: ORACLE_PASSWORD,
            connectString,
            poolMin: 1,
            poolMax: 10,
            poolIncrement: 1
        });
        oracleDisponível = true;
        console.log("Pool do OracleDB conectado com sucesso.");
    } catch (erro) {
        oracleDisponível = false;
        console.warn("OracleDB não está disponível. Usando dados em memória como fallback.");
        console.warn("Detalhe:", (erro as Error).message);
    }
}

export async function getConn() {
    return oracledb.getPool().getConnection();
}


export async function closePool() {
    try {
        await oracledb.getPool().close(10);
    } catch {
        console.log("Erro ao fechar o pool. Ele não existia ou ja estáva fechado");
    }
}
