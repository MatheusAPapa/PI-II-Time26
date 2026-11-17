/* Autor: Matheus Augusto Papa Batista */
import { Router, Request, Response } from "express";
import { consultar } from "../data/conexao";
import { oracleDisponível } from "../BD";
import { usuarios } from "../data/dados";
import { autenticar, autorizar } from "../middleware/auth";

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

    let usuario: any = null;

    if (oracleDisponível) {
        try {
            const linhas = await consultar<any>(
                `SELECT ID, NOME, EMAIL, SENHA, PERFIL FROM USUARIOS WHERE EMAIL = :email`,
                { email: email.trim() }
            );
            if (linhas.length > 0) {
                const u = linhas[0];
                if (u.SENHA === senha) {
                    usuario = { id: u.ID, nome: u.NOME, email: u.EMAIL, perfil: u.PERFIL };
                }
            }
        } catch {
            // Fallback para memória abaixo
        }
    }

    if (!usuario) {
        usuario = usuarios.find((u) => u.email === email.trim() && u.senha === senha);
    }

    console.log("DEBUG LOGIN: email=", email.trim(), "usuarioEncontrado=", usuario ? { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil } : null);

    //verificando ususário
    if(!usuario) {
        return res.status(401).json({erro: "Email ou senha inválidos"});
    }
    
    return res.status(200).json({
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        perfil: usuario.perfil
    });
});

router.get("/usuarios", autenticar, autorizar("Administrador"), (req:Request, res:Response) => {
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
