/* Autor: Matheus Augusto Papa Batista */
/* Rotas de login: POST /login autentica o usuário no Oracle, GET /usuarios lista todos, GET /usuarios/:id busca por ID */
import { Router, Request, Response } from "express";
import { getConn } from "../db";

const router = Router();

router.post("/login", async (req: Request, res: Response) => {
    const { email, senha } = req.body;

    //verificando email e senha são strings e se eles existem
    if (typeof email !== "string" || typeof senha !== "string" || !email.trim() || !senha) {
        return res.status(400).json({ erro: "Email e senha são obrigatórios" });
    }

    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(
            `SELECT ID AS "id", NOME AS "nome", EMAIL AS "email", PERFIL AS "perfil"
             FROM USUARIOS
             WHERE EMAIL = :email AND SENHA = :senha`,
            { email: email.trim(), senha },
            { autoCommit: true }
        );

        const usuario = result.rows?.[0];

        if (!usuario) {
            return res.status(401).json({ erro: "Email ou senha inválidos" });
        }

        return res.status(200).json({
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            perfil: usuario.perfil
        });
    } catch (erro) {
        console.error("Erro no login:", erro);
        return res.status(500).json({ erro: "Erro interno do servidor." });
    } finally {
        if (conn) await conn.close();
    }
});

router.get("/usuarios", async (req: Request, res: Response) => {
    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(
            `SELECT ID AS "id", NOME AS "nome", EMAIL AS "email", PERFIL AS "perfil"
             FROM USUARIOS`,
            {},
            { autoCommit: true }
        );

        return res.status(200).json(result.rows ?? []);
    } catch (erro) {
        console.error("Erro ao listar usuários:", erro);
        return res.status(500).json({ erro: "Erro interno do servidor." });
    } finally {
        if (conn) await conn.close();
    }
});

router.get("/usuarios/:id", async (req: Request, res: Response) => {
    const id_usuario = Number(req.params.id);

    let conn;
    try {
        conn = await getConn();
        const result = await conn.execute(
            `SELECT ID AS "id", NOME AS "nome", EMAIL AS "email", PERFIL AS "perfil"
             FROM USUARIOS
             WHERE ID = :id`,
            { id: id_usuario },
            { autoCommit: true }
        );

        const usuario = result.rows?.[0];

        if (!usuario) {
            return res.status(404).json({ erro: "Usuário não encontrado" });
        }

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

export default router;
