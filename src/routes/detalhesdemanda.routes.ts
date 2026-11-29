// Daniel de Castro
import { Router, Request, Response } from "express";
import { autenticar } from "../middleware/auth";
import { consultar } from "../data/conexao";
// Rotas de Detalhes da Demanda
const router = Router();

// Buscar demanda pelo ID
router.get("/demandas/:id", autenticar, async (req: Request, res: Response) => {
    const id = Number(req.params.id);

    // Usuário já autenticado pelo middleware (disponível em req.usuario)
    const usuarioLogado = (req as any).usuario;
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para ver os detalhes da demanda." });
        return;
    }

    let demanda: any = null;

    try {
        const linhas = await consultar<any>(`
            SELECT ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
                   PROJETO_ID, RESPONSAVEL_ID,
                   TO_CHAR(DATA_CRIACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_CRIACAO,
                   TO_CHAR(DATA_ATUALIZACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_ATUALIZACAO,
                   TO_CHAR(PRAZO, 'YYYY-MM-DD') AS PRAZO
              FROM DEMANDAS
             WHERE ID = :id
        `, { id });
        demanda = linhas[0];
    } catch {
        res.status(500).json({ erro: "Erro ao buscar demanda no banco de dados." });
        return;
    }

    if (!demanda) {
        res.status(404).json({ erro: "Demanda não encontrada." });
        return;
    }

    // Controle de acesso por perfil (item 2.1 do escopo):
    // - Membro da Equipe: só demandas onde é responsável
    // - Líder de Projeto: só demandas de projetos vinculados
    const perfil = usuarioLogado.perfil;
    const idUsuario = usuarioLogado.id;
    const respId = demanda.RESPONSAVEL_ID;
    const projetoIdDemanda = demanda.PROJETO_ID;

    if (perfil === "Membro da Equipe") {
        if (respId !== idUsuario) {
            res.status(403).json({ erro: "Você só pode ver detalhes de demandas das quais é responsável." });
            return;
        }
    } else if (perfil === "Líder de Projeto") {
        try {
            const projetosVinculados = await consultar<any>(
                `SELECT PROJETO_ID FROM PROJETO_USUARIO WHERE USUARIO_ID = :idUsuario`,
                { idUsuario }
            );
            const projetosPermitidos = projetosVinculados.map((p: any) => p.PROJETO_ID);
            if (!projetosPermitidos.includes(projetoIdDemanda)) {
                res.status(403).json({ erro: "Você só pode ver detalhes de demandas de projetos aos quais está vinculado." });
                return;
            }
        } catch {
            res.status(403).json({ erro: "Você só pode ver detalhes de demandas de projetos aos quais está vinculado." });
            return;
        }
    }

    res.status(200).json(demanda);
});

// Listar comentarios de uma demanda
router.get("/demandas/:id/comentarios", autenticar, async (req: Request, res: Response) => {
    const id = Number(req.params.id);

    const usuarioLogado = (req as any).usuario;
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para ver os comentários." });
        return;
    }

    // Verifica se a demanda existe
    let demandaExiste = false;
    try {
        const demandaLinhas = await consultar<any>(`SELECT ID FROM DEMANDAS WHERE ID = :id`, { id });
        demandaExiste = demandaLinhas.length > 0;
    } catch {
        res.status(500).json({ erro: "Erro ao verificar demanda no banco de dados." });
        return;
    }

    if (!demandaExiste) {
        res.status(404).json({ erro: "Demanda não encontrada." });
        return;
    }

    // Controle de acesso por perfil
    const perfil = usuarioLogado.perfil;
    const idUsuario = usuarioLogado.id;

    async function demandaPertenceAoUsuario(demandaId: number): Promise<{ permitido: boolean; projetoId?: number | null }> {
        try {
            const linhas = await consultar<any>(`SELECT RESPONSAVEL_ID, PROJETO_ID FROM DEMANDAS WHERE ID = :demandaId`, { demandaId });
            if (linhas.length > 0) {
                return {
                    permitido: linhas[0].RESPONSAVEL_ID === idUsuario,
                    projetoId: linhas[0].PROJETO_ID,
                };
            }
            return { permitido: false, projetoId: null };
        } catch {
            return { permitido: false, projetoId: null };
        }
    }

    if (perfil === "Membro da Equipe") {
        const acesso = await demandaPertenceAoUsuario(id);
        if (!acesso.permitido) {
            res.status(403).json({ erro: "Você só pode ver comentários de demandas das quais é responsável." });
            return;
        }
    } else if (perfil === "Líder de Projeto") {
        const acesso = await demandaPertenceAoUsuario(id);
        try {
            const projetosVinculados = await consultar<any>(
                `SELECT PROJETO_ID FROM PROJETO_USUARIO WHERE USUARIO_ID = :idUsuario`,
                { idUsuario }
            );
            const projetosPermitidos = projetosVinculados.map((p: any) => p.PROJETO_ID);
            const vinculadoAoProjeto = acesso.projetoId !== null && acesso.projetoId !== undefined && projetosPermitidos.includes(acesso.projetoId);
            if (!acesso.permitido && !vinculadoAoProjeto) {
                res.status(403).json({ erro: "Você só pode ver comentários de demandas de projetos aos quais está vinculado." });
                return;
            }
        } catch {
            res.status(403).json({ erro: "Você só pode ver comentários de demandas de projetos aos quais está vinculado." });
            return;
        }
    }

    let lista: any[] = [];

    try {
        const linhas = await consultar<any>(`
            SELECT C.ID, C.DEMANDA_ID, C.USUARIO_ID, C.TEXTO,
                   TO_CHAR(C.DATA_HORA, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_HORA,
                   U.NOME AS USUARIO_NOME
              FROM COMENTARIOS C
              JOIN USUARIOS U ON C.USUARIO_ID = U.ID
             WHERE C.DEMANDA_ID = :id
             ORDER BY C.DATA_HORA ASC
        `, { id });
        lista = linhas.map((l: any) => ({
            id: l.ID,
            demandaId: l.DEMANDA_ID,
            usuarioId: l.USUARIO_ID,
            usuarioNome: l.USUARIO_NOME,
            texto: l.TEXTO,
            dataHora: l.DATA_HORA,
        }));
    } catch {
        res.status(500).json({ erro: "Erro ao carregar comentários no banco de dados." });
        return;
    }

    res.status(200).json(lista);
});

// Adicionar comentario
router.post("/demandas/:id/comentarios", autenticar, async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const { usuarioId, texto } = req.body ?? {};

    const usuarioLogado = (req as any).usuario;
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para adicionar comentários." });
        return;
    }

    // Verifica se a demanda existe no Oracle
    let respId: number | null = null;
    let projetoIdDemanda: number | null = null;
    let demandaEncontrada = false;

    try {
        const demandaLinhas = await consultar<any>(`SELECT ID, RESPONSAVEL_ID, PROJETO_ID FROM DEMANDAS WHERE ID = :id`, { id });
        if (demandaLinhas.length > 0) {
            respId = demandaLinhas[0].RESPONSAVEL_ID;
            projetoIdDemanda = demandaLinhas[0].PROJETO_ID;
            demandaEncontrada = true;
        }
    } catch {
        res.status(500).json({ erro: "Erro ao verificar demanda no banco de dados." });
        return;
    }

    if (!demandaEncontrada) {
        res.status(404).json({ erro: "Demanda não encontrada." });
        return;
    }

    const perfil = usuarioLogado.perfil;
    const idUsuario = usuarioLogado.id;

    // Controle de acesso por perfil
    if (perfil !== "Administrador" && perfil !== "Líder de Projeto") {
        // Membro da Equipe só pode comentar em demandas onde é responsável
        if (respId !== idUsuario) {
            res.status(403).json({ erro: "Você só pode comentar em demandas das quais é responsável." });
            return;
        }
        // O usuarioId enviado deve ser o próprio usuário logado
        if (usuarioId !== idUsuario) {
            res.status(403).json({ erro: "Você só pode comentar como você mesmo." });
            return;
        }
    } else if (perfil === "Líder de Projeto") {
        // Líder só pode comentar em demandas de projetos aos quais está vinculado
        if (projetoIdDemanda === null) {
            res.status(403).json({ erro: "Você só pode comentar em demandas de projetos aos quais está vinculado." });
            return;
        }
        try {
            const projetosVinculados = await consultar<any>(
                `SELECT PROJETO_ID FROM PROJETO_USUARIO WHERE USUARIO_ID = :idUsuario`,
                { idUsuario }
            );
            const projetosPermitidos = projetosVinculados.map((p: any) => p.PROJETO_ID);
            if (!projetosPermitidos.includes(projetoIdDemanda)) {
                res.status(403).json({ erro: "Você só pode comentar em demandas de projetos aos quais está vinculado." });
                return;
            }
        } catch {
            res.status(403).json({ erro: "Você só pode comentar em demandas de projetos aos quais está vinculado." });
            return;
        }
    }

    if (typeof texto !== "string" || texto.trim() === "") {
        res.status(400).json({ erro: "Comentário vazio." });
        return;
    }

    // Verifica se o usuarioId existe no banco
    try {
        const usuarioLinhas = await consultar<any>(`SELECT ID FROM USUARIOS WHERE ID = :usuarioId`, { usuarioId });
        if (usuarioLinhas.length === 0) {
            res.status(400).json({ erro: "Usuário inválido." });
            return;
        }
    } catch {
        // Se falhar na validação, continua mesmo assim
    }

    // Insere o comentário no banco
    try {
        await consultar<any>(`
            INSERT INTO COMENTARIOS (DEMANDA_ID, USUARIO_ID, TEXTO, DATA_HORA)
            VALUES (:id, :usuarioId, :texto, SYSDATE)`,
            { id, usuarioId, texto: texto.trim() });

        // Busca o comentário recém-criado para retornar
        const comentarioLinhas = await consultar<any>(`
            SELECT C.ID, C.DEMANDA_ID, C.USUARIO_ID, C.TEXTO,
                   TO_CHAR(C.DATA_HORA, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_HORA
              FROM COMENTARIOS C
             WHERE C.ID = (SELECT MAX(ID) FROM COMENTARIOS)`);

        const comentario = comentarioLinhas[0];

        res.status(201).json({
            id: comentario.ID,
            demandaId: comentario.DEMANDA_ID,
            usuarioId: comentario.USUARIO_ID,
            texto: comentario.TEXTO,
            dataHora: comentario.DATA_HORA,
        });
    } catch (erro) {
        console.error("Erro ao inserir comentário no Oracle:", erro);
        res.status(500).json({ erro: "Erro ao salvar comentário." });
    }
});

// Histórico de alterações de uma demanda
router.get("/demandas/:id/historico", autenticar, async (req: Request, res: Response) => {
    const id = Number(req.params.id);

    const usuarioLogado = (req as any).usuario;
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para ver o histórico." });
        return;
    }

    // Controle de acesso por perfil (item 2.1 do escopo):
    // - Membro da Equipe: só histórico de demandas onde é responsável
    // - Líder de Projeto: só histórico de demandas de projetos vinculados
    const perfil = usuarioLogado.perfil;
    const idUsuario = usuarioLogado.id;

    async function demandaPertenceAoUsuario(demandaId: number): Promise<{ permitido: boolean; projetoId?: number | null }> {
        try {
            const linhas = await consultar<any>(`SELECT RESPONSAVEL_ID, PROJETO_ID FROM DEMANDAS WHERE ID = :demandaId`, { demandaId });
            if (linhas.length > 0) {
                return {
                    permitido: linhas[0].RESPONSAVEL_ID === idUsuario,
                    projetoId: linhas[0].PROJETO_ID,
                };
            }
            return { permitido: false, projetoId: null };
        } catch {
            return { permitido: false, projetoId: null };
        }
    }

    const acesso = await demandaPertenceAoUsuario(id);

    if (perfil === "Membro da Equipe") {
        if (!acesso.permitido) {
            res.status(403).json({ erro: "Você só pode ver o histórico de demandas das quais é responsável." });
            return;
        }
    } else if (perfil === "Líder de Projeto") {
        try {
            const projetosVinculados = await consultar<any>(
                `SELECT PROJETO_ID FROM PROJETO_USUARIO WHERE USUARIO_ID = :idUsuario`,
                { idUsuario }
            );
            const projetosPermitidos = projetosVinculados.map((p: any) => p.PROJETO_ID);
            const vinculadoAoProjeto = acesso.projetoId !== null && acesso.projetoId !== undefined && projetosPermitidos.includes(acesso.projetoId);
            if (!acesso.permitido && !vinculadoAoProjeto) {
                res.status(403).json({ erro: "Você só pode ver o histórico de demandas de projetos aos quais está vinculado." });
                return;
            }
        } catch {
            res.status(403).json({ erro: "Você só pode ver o histórico de demandas de projetos aos quais está vinculado." });
            return;
        }
    }

    // Verifica se a demanda existe
    let demandaExiste = false;
    try {
        const linhas = await consultar<any>(`SELECT ID FROM DEMANDAS WHERE ID = :id`, { id });
        demandaExiste = linhas.length > 0;
    } catch {
        res.status(500).json({ erro: "Erro ao verificar demanda no banco de dados." });
        return;
    }

    if (!demandaExiste) {
        res.status(404).json({ erro: "Demanda não encontrada." });
        return;
    }

    let lista: any[] = [];

    try {
        const linhas = await consultar<any>(`
            SELECT H.ID, H.DEMANDA_ID, H.USUARIO_ID, H.CAMPO_ALTERADO,
            H.VALOR_ANTERIOR, H.VALOR_NOVO,
            TO_CHAR(H.DATA_HORA, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_HORA,
            U.NOME AS USUARIO_NOME
            FROM HISTORICO_ALTERACOES H
            JOIN USUARIOS U ON H.USUARIO_ID = U.ID
            WHERE H.DEMANDA_ID = :id
            ORDER BY H.DATA_HORA ASC
        `, { id });
        lista = linhas.map((l: any) => ({
            id: l.ID,
            demandaId: l.DEMANDA_ID,
            usuarioId: l.USUARIO_ID,
            usuarioNome: l.USUARIO_NOME,
            campoAlterado: l.CAMPO_ALTERADO,
            valorAnterior: l.VALOR_ANTERIOR,
            valorNovo: l.VALOR_NOVO,
            dataHora: l.DATA_HORA,
        }));
    } catch {
        res.status(500).json({ erro: "Erro ao carregar histórico no banco de dados." });
        return;
    }

    res.status(200).json(lista);
});

export default router;
