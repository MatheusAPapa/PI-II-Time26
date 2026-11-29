// Matheus Augusto Papa Batista
// Rotas de autenticação conforme Aula 11 (bcryptjs + express-session)

import { Router, Request, Response } from "express";
import { consultar } from "../data/conexao";
import { autenticar, autorizar } from "../middleware/auth";
import bcrypt from "bcryptjs";

const router = Router();

/*
  POST /login
  Recebe email e senha, busca o usuário no Oracle, compara a senha com bcrypt.compare(), cria a sessão e retorna os dados do usuário sem a senha.
*/
router.post("/login", async (req: Request, res: Response) => {
  const { email, senha } = req.body;

  if (typeof email !== "string" || typeof senha !== "string" || !email.trim() || !senha) {
    return res.status(400).json({ erro: "Email e senha são obrigatórios." });
  }

  try {
    const linhas = await consultar<any>(
      `SELECT ID, NOME, EMAIL, SENHA AS SENHA_HASH, PERFIL FROM USUARIOS WHERE EMAIL = :email`,
      { email: email.trim() }
    );

    if (linhas.length === 0) {
      return res.status(401).json({ erro: "Email ou senha inválidos." });
    }

    const u = linhas[0];
    let senhaValida = false;

    // Se a senha armazenada for um hash bcrypt, compara com bcrypt.compare.
    // Senão (texto puro, conforme seed_oracle.sql), compara diretamente.
    if (typeof u.SENHA_HASH === "string" && (u.SENHA_HASH.startsWith("$2a$") || u.SENHA_HASH.startsWith("$2b$"))) {
      senhaValida = await bcrypt.compare(senha, u.SENHA_HASH);
    } else {
      senhaValida = u.SENHA_HASH === senha;
    }

    if (!senhaValida) {
      return res.status(401).json({ erro: "Email ou senha inválidos." });
    }

    const usuario = { id: u.ID, nome: u.NOME, email: u.EMAIL, perfil: u.PERFIL };

    // Cria a sessão no servidor (express-session) e envia cookie HttpOnly ao navegador
    (req.session as any).usuario = usuario;

    return res.status(200).json({
      id: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil,
    });
  } catch (erro) {
    console.error("Erro no login:", erro);
    return res.status(500).json({ erro: "Erro interno do servidor." });
  }
});

/*
  GET /auth/me
  Retorna os dados do usuário atualmente logado na sessão.
  Útil para o frontend exibir nome/perfil e ajustar a interface.
*/
router.get("/auth/me", autenticar, (_req: Request, res: Response) => {
  const usuario = (_req as any).usuario;
  return res.status(200).json({
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
  });
});

/*
  POST /auth/logout
  Destroi a sessão e limpa o cookie portal.sid.
*/
router.post("/auth/logout", autenticar, (req: Request, res: Response) => {
  req.session.destroy(() => {
    res.clearCookie("portal.sid");
    return res.status(200).json({ mensagem: "Logout realizado com sucesso." });
  });
});

router.get("/usuarios", autenticar, autorizar("Administrador"), async (_req: Request, res: Response) => {
  try {
    const linhas = await consultar<any>(
      `SELECT ID, NOME, EMAIL, PERFIL FROM USUARIOS`
    );
    const lista = linhas.map((u: any) => ({
      id: u.ID,
      nome: u.NOME,
      email: u.EMAIL,
      perfil: u.PERFIL,
    }));
    return res.status(200).json(lista);
  } catch (erro) {
    console.error("Erro ao listar usuários:", erro);
    return res.status(500).json({ erro: "Erro interno do servidor." });
  }
});

router.get("/usuarios/:id", autenticar, autorizar("Administrador"), async (req: Request, res: Response) => {
  const id_usuario = Number(req.params.id);
  try {
    const linhas = await consultar<any>(
      `SELECT ID, NOME, EMAIL, PERFIL FROM USUARIOS WHERE ID = :id`,
      { id: id_usuario }
    );

    if (linhas.length === 0) {
      return res.status(404).json({ erro: "Usuário não encontrado." });
    }

    const u = linhas[0];
    return res.status(200).json({
      id: u.ID,
      nome: u.NOME,
      email: u.EMAIL,
      perfil: u.PERFIL,
    });
  } catch (erro) {
    console.error("Erro ao buscar usuário:", erro);
    return res.status(500).json({ erro: "Erro interno do servidor." });
  }
});

export default router;