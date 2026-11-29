// Rafael Salazar Ahumada Comitre
// Pool de conexões Oracle Database

import oracledb from "oracledb";
import "dotenv/config";

const { ORACLE_HOST, ORACLE_PORT, ORACLE_SERVICE, ORACLE_USER, ORACLE_PASSWORD } = process.env;

const connectString = `${ORACLE_HOST}:${ORACLE_PORT}/${ORACLE_SERVICE}`;

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;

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
        console.log("Pool do OracleDB conectado com sucesso.");
    } catch (erro) {
        console.error("OracleDB não está disponível. O sistema requer conexão com o banco de dados para funcionar.");
        console.error("Detalhe:", (erro as Error).message);
        process.exit(1);
    }
}

export async function getConn() {
    return oracledb.getPool().getConnection();
}

export async function closePool() {
    try {
        await oracledb.getPool().close(10);
    } catch {
        console.log("Erro ao fechar o pool. Ele não existia ou já estava fechado");
    }
}
