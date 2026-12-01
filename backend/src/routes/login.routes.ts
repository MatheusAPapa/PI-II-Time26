/* Autor: Matheus Augusto Papa Batista */
import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import { consultar } from "../data/conexao";
import { oracleDisponível } from "../BD";
import { usuarios } from "../data/dados";
import { autenticar, autorizar, UsuarioAutenticado } from "../middleware/auth";

const router = Router();

router.post("/login", async (req:Request, res:Response) => {
    const {email, senha} = req.body;

    //verificando email e senha são strings e se eles existem
    if(typeof email !== "string" || typeof senha !== "string" || !email.trim() || !senha) {
        return res.status(400).json({erro: "Email e senha são obrigatórios"});
    }

    //mesma validação de senha que o formulário usa
    if (senha.length < 8) {
        return res.status(400).json({erro: "A senha deve conter pelo menos 8 caracteres!"});
    }
    if (!/[A-Z]/.test(senha)) {
        return res.status(400).json({erro: "A senha deve conter pelo menos 1 caractere maiúsculo!"});
    }
    if (!/[a-z]/.test(senha)) {
        return res.status(400).json({erro: "A senha deve conter pelo menos 1 caractere minúsculo!"});
    }
    if (!/[0-9]/.test(senha)) {
        return res.status(400).json({erro: "A senha deve conter pelo menos 1 número!"});
    }
    if (!/[#@!_]/.test(senha)) {
        return res.status(400).json({erro: "A senha deve conter pelo menos 1 caractere especial ('#', '@', '_', '!')!"});
    }

    const emailNormalizado = email.trim().toLowerCase();
    let hash: string | null = null;
    let dadosBanco: { id: number; nome: string; email: string; perfil: string } | null = null;

    if (oracleDisponível) {
        try {
            const linhas = await consultar<any>(
                `SELECT ID, NOME, EMAIL, SENHA_HASH, PERFIL FROM USUARIOS WHERE LOWER(EMAIL) = :email`,
                { email: emailNormalizado }
            );
            if (linhas.length > 0) {
                hash = linhas[0].SENHA_HASH;
                dadosBanco = {
                    id: linhas[0].ID,
                    nome: linhas[0].NOME,
                    email: linhas[0].EMAIL,
                    perfil: linhas[0].PERFIL,
                };
            }
        } catch {
            // Fallback para memória abaixo
        }
    }

    if (!hash || !dadosBanco) {
        const local = usuarios.find(
            (u) => u.email.toLowerCase() === emailNormalizado
        );
        if (local) {
            hash = local.senhaHash;
            dadosBanco = {
                id: local.id,
                nome: local.nome,
                email: local.email,
                perfil: local.perfil,
            };
        }
    }

    // Mesmo 401 para e-mail inexistente e senha errada: não revela quais contas existem.
    const senhaCorreta = hash ? await bcrypt.compare(senha, hash) : false;
    if (!senhaCorreta || !dadosBanco) {
        return res.status(401).json({erro: "Email ou senha inválidos"});
    }

    // Perfil vem do banco, nunca do corpo da requisição. Hash nunca entra na sessão.
    const usuarioSessao: UsuarioAutenticado = {
        id: dadosBanco.id,
        nome: dadosBanco.nome,
        email: dadosBanco.email,
        perfil: dadosBanco.perfil,
    };

    req.session.regenerate((erro) => {
        if (erro) {
            return res.status(500).json({erro: "Não foi possível iniciar a sessão."});
        }
        req.session.usuario = usuarioSessao;
        return res.status(200).json(usuarioSessao);
    });
    return;
});

// Dados do usuário da sessão atual; o frontend usa para montar o cabeçalho.
router.get("/sessao", (req:Request, res:Response) => {
    if (!req.session.usuario) {
        return res.status(401).json({erro: "Sem sessão ativa."});
    }
    return res.status(200).json(req.session.usuario);
});

router.post("/logout", (req:Request, res:Response) => {
    req.session.destroy((erro) => {
        if (erro) {
            return res.status(500).json({erro: "Não foi possível encerrar a sessão."});
        }
        res.clearCookie("portal.sid", {
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: false,
        });
        return res.status(200).json({mensagem: "Sessão encerrada."});
    });
});

router.get("/usuarios", autenticar, autorizar("Administrador", "Líder de Projeto"), (req:Request, res:Response) => {
    //achando o usuário específico
    const lista = usuarios.map((u) => ({
        id: u.id,
        nome: u.nome,
        email: u.email,
        perfil: u.perfil
    }));

    return res.status(200).json(lista);
});

router.get("/usuarios/:id", autenticar, autorizar("Administrador"), (req:Request, res:Response) => {
    //achando o usuário
    const id_usuario = Number(req.params.id);
    const usuario = usuarios.find((u) => u.id === id_usuario);

    //verificando se ele existe
    if(!usuario) {
        return res.status(404).json({erro: "Usuário não encontrado"});
    }

    return res.status(200).json({
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil
    })
})

export default router;
