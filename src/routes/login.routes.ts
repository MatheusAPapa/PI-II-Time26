/* Autor: Matheus Augusto Papa Batista */
import { Router, Request, Response } from "express";
import { usuarios } from "../data/dados";

const router = Router();

router.post("/login", (req:Request, res:Response) => {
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

    //achando usuário na lista de usuários temporaria, enquanto não tem banco de dados
    const usuario = usuarios.find((u) => u.email === email.trim() && u.senha === senha);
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

router.get("/usuarios", (req:Request, res:Response) => {
    //achando o usuário específico
    const lista = usuarios.map((u) => ({
        id: u.id,
        nome: u.nome,
        email: u.email,
        perfil: u.perfil
    }));

    return res.status(200).json(lista);
});

router.get("/usuarios/:id", (req:Request, res:Response) => {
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