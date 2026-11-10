/* Autor: Matheus Augusto Papa Batista */
/* Rotas de login: POST /login autentica o usuário no Oracle, GET /usuarios lista todos, GET /usuarios/:id busca por ID */

import { Router, Request, Response } from "express";
import { getConn } from "../db";

// Interface que define a estrutura de um usuário retornada pelo banco
interface Usuario {
    id: Number;
    nome: String;
    email: String;
    perfil: String;
}

// Cria o roteador Express para as rotas de login e usuários
const router = Router();

// POST /login: autentica o usuário verificando e-mail e senha no banco Oracle
router.post("/login", async (req: Request, res: Response) => {
    const { email, senha } = req.body;

    // Valida se e-mail e senha foram enviados e são strings válidas
    if (typeof email !== "string" || typeof senha !== "string" || !email.trim() || !senha) {
        return res.status(400).json({ erro: "Email e senha são obrigatórios" });
    }

    let conn;
    try {
        // Obtém uma conexão do pool do Oracle
        conn = await getConn();

        // Consulta o usuário pelo e-mail e senha, usando binds para evitar SQL injection
        // Aliases com aspas duplas garantem que os nomes das colunas venham minúsculos no JSON
        const result = await conn.execute<Usuario>(
            `SELECT ID AS "id", NOME AS "nome", EMAIL AS "email", PERFIL AS "perfil"
             FROM USUARIOS
             WHERE EMAIL = :email AND SENHA = :senha`,
            { email: email.trim(), senha },
            { autoCommit: true }
        );

        // Pega a primeira linha retornada (ou undefined se não houver)
        const usuario = result.rows?.[0];

        // Se não encontrou usuário, retorna erro 401 (não autorizado)
        if (!usuario) {
            return res.status(401).json({ erro: "Email ou senha inválidos" });
        }

        // Retorna os dados do usuário autenticado com status 200
        return res.status(200).json({
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            perfil: usuario.perfil
        });
    } catch (erro) {
        // Em caso de erro no banco ou na consulta, retorna 500
        console.error("Erro no login:", erro);
        return res.status(500).json({ erro: "Erro interno do servidor." });
    } finally {
        // Sempre devolve a conexão ao pool, mesmo se houver erro
        if (conn) await conn.close();
    }
});

// GET /usuarios: lista todos os usuários cadastrados no banco
router.get("/usuarios", async (req: Request, res: Response) => {
    let conn;
    try {
        conn = await getConn();

        // Consulta todos os usuários da tabela USUARIOS
        const result = await conn.execute<Usuario>(
            `SELECT ID AS "id", NOME AS "nome", EMAIL AS "email", PERFIL AS "perfil"
             FROM USUARIOS`,
            {},
            { autoCommit: true }
        );

        // Retorna a lista de usuários (ou array vazio se não houver nenhum)
        return res.status(200).json(result.rows ?? []);
    } catch (erro) {
        console.error("Erro ao listar usuários:", erro);
        return res.status(500).json({ erro: "Erro interno do servidor." });
    } finally {
        if (conn) await conn.close();
    }
});

// GET /usuarios/:id: busca um usuário específico pelo ID
router.get("/usuarios/:id", async (req: Request, res: Response) => {
    // Converte o parâmetro da URL para número
    const id_usuario = Number(req.params.id);

    let conn;
    try {
        conn = await getConn();

        // Consulta o usuário pelo ID usando bind para evitar SQL injection
        const result = await conn.execute<Usuario>(
            `SELECT ID AS "id", NOME AS "nome", EMAIL AS "email", PERFIL AS "perfil"
             FROM USUARIOS
             WHERE ID = :id`,
            { id: id_usuario },
            { autoCommit: true }
        );

        const usuario = result.rows?.[0];

        // Se não encontrar o usuário com esse ID, retorna 404 (não encontrado)
        if (!usuario) {
            return res.status(404).json({ erro: "Usuário não encontrado" });
        }

        // Retorna os dados do usuário encontrado com status 200
        return res.status(200).json({
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            perfil: usuario.perfil
        });
    } catch (erro) {
        console.error("Erro ao buscar usuário:", erro);
        return res.status(500).json({ erro: "Erro interno do servidor." });
    } finally {
        if (conn) await conn.close();
    }
});

// Exporta o roteador para ser usado no arquivo principal do servidor (index.ts)
export default router;
