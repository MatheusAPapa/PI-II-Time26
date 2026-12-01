// Daniel de Castro
import { Router, Request, Response } from "express";
import { autenticar } from "../middleware/auth";
import { consultar } from "../data/conexao";
import { oracleDisponível } from "../BD";
import { demandas, usuarios, projetos, projetosDoUsuario, projetosDoUsuarioComBanco } from "../data/dados";
// Rotas de Detalhes da Demanda
const router = Router();

// Comentários armazenados em memória (fallback quando Oracle não está disponível)
const comentariosMemoria: {
    id: number;
    demandaId: number;
    usuarioId: number;
    texto: string;
    dataHora: string;
}[] = [];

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

    if (oracleDisponível) {
        try {
            const linhas = await consultar<any>(`
                SELECT D.ID, D.TITULO, D.DESCRICAO, D.TIPO, D.PRIORIDADE, D.STATUS,
                       D.PROJETO_ID, D.RESPONSAVEL_ID,
                       TO_CHAR(D.DATA_INICIO, 'YYYY-MM-DD') AS DATA_INICIO,
                       TO_CHAR(D.DATA_CRIACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_CRIACAO,
                       TO_CHAR(D.DATA_ATUALIZACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_ATUALIZACAO,
                       TO_CHAR(D.PRAZO, 'YYYY-MM-DD') AS PRAZO,
                       U.NOME AS RESPONSAVEL,
                       P.NOME AS PROJETO
                      FROM DEMANDAS D
                      LEFT JOIN USUARIOS U ON D.RESPONSAVEL_ID = U.ID
                     WHERE D.ID = :id
                `, { id });
            demanda = linhas[0];
        } catch {
            // Ignora erro Oracle, tenta memória abaixo
        }
    }
    // Fallback: busca na memória se Oracle não encontrou ou não está disponível
    if (!demanda) {
        const d = demandas.find((d) => d.id === id);
        if (d) {
            demanda = {
                ID: d.id,
                TITULO: d.titulo,
                DESCRICAO: d.descricao,
                TIPO: d.tipo,
                PRIORIDADE: d.prioridade,
                STATUS: d.status,
                PROJETO_ID: d.projetoId,
                RESPONSAVEL_ID: d.responsavelId,
                DATA_CRIACAO: d.dataCriacao,
                DATA_ATUALIZACAO: d.dataAtualizacao,
                PRAZO: d.prazo,
                RESPONSAVEL: usuarios.find((u) => u.id === d.responsavelId)?.nome ?? null,
                PROJETO: projetos.find((p) => p.id === d.projetoId)?.nome ?? null,
            };
        }
        demanda = demanda || null;
    }

    if (!demanda) {
        res.status(404).json({ erro: "Demanda nao encontrada" });
        return;
    }

    // Controle de acesso por perfil (item 2.1 do escopo):
    //   - Membro da Equipe: só demandas onde é responsável
    //   - Líder de Projeto: só demandas de projetos vinculados
    const perfil = usuarioLogado.perfil;
    const idUsuario = usuarioLogado.id;
    const respId = demanda.RESPONSAVEL_ID ?? demanda.responsavelId;
    const projetoIdDemanda = demanda.PROJETO_ID ?? demanda.projetoId;

    if (perfil === "Membro da Equipe") {
        if (respId !== idUsuario) {
            res.status(403).json({ erro: "Você só pode ver detalhes de demandas das quais é responsável." });
            return;
        }
    } else if (perfil === "Líder de Projeto") {
        const projetosPermitidos = projetosDoUsuario(idUsuario, perfil);
        if (!projetosPermitidos.includes(projetoIdDemanda)) {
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

    if (oracleDisponível) {
        try {
            const demandaLinhas = await consultar<any>(`SELECT ID FROM DEMANDAS WHERE ID = :id`, { id });
            demandaExiste = demandaLinhas.length > 0;
        } catch {
            // Ignora erro, tenta memória abaixo
        }
    }
    if (!demandaExiste) {
        demandaExiste = demandas.some((d) => d.id === id);
    }

    if (!demandaExiste) {
        res.status(404).json({ erro: "Demanda nao encontrada" });
        return;
    }

    // Controle de acesso por perfil
    const perfil = usuarioLogado.perfil;
    const idUsuario = usuarioLogado.id;

    async function demandaPertenceAoUsuario(demandaId: number): Promise<{ permitido: boolean; projetoId?: number | null }> {
        if (oracleDisponível) {
            try {
                const linhas = await consultar<any>(`SELECT RESPONSAVEL_ID, PROJETO_ID FROM DEMANDAS WHERE ID = :demandaId`, { demandaId });
                if (linhas.length > 0) {
                    return {
                        permitido: linhas[0].RESPONSAVEL_ID === idUsuario,
                        projetoId: linhas[0].PROJETO_ID,
                    };
                }
                // Não encontrou no Oracle, tenta memória abaixo
            } catch {
                // Ignora erro Oracle, tenta memória abaixo
            }
        }
        // Fallback: busca na memória
        const d = demandas.find((x) => x.id === demandaId);
        if (!d) return { permitido: false, projetoId: null };
        return {
            permitido: d.responsavelId === idUsuario,
            projetoId: d.projetoId,
        };
    }

    if (perfil === "Membro da Equipe") {
        const acesso = await demandaPertenceAoUsuario(id);
        if (!acesso.permitido) {
            res.status(403).json({ erro: "Você não tem permissão para ver comentários desta demanda." });
            return;
        }
    } else if (perfil === "Líder de Projeto") {
        const acesso = await demandaPertenceAoUsuario(id);
        const projetosPermitidos = projetosDoUsuario(idUsuario, perfil);
        const vinculadoAoProjeto = acesso.projetoId !== null && acesso.projetoId !== undefined && projetosPermitidos.includes(acesso.projetoId);
        if (!acesso.permitido && !vinculadoAoProjeto) {
            res.status(403).json({ erro: "Você só pode ver comentários de demandas de projetos aos quais está vinculado." });
            return;
        }
    }

    let lista: any[] = [];

    if (oracleDisponível) {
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
            // Fallback: usa comentários em memória
            lista = comentariosMemoria
                .filter((c) => c.demandaId === id)
                .map((c) => ({
                    id: c.id,
                    demandaId: c.demandaId,
                    usuarioId: c.usuarioId,
                    usuarioNome: usuarios.find((u) => u.id === c.usuarioId)?.nome ?? "Usuário",
                    texto: c.texto,
                    dataHora: c.dataHora,
                }));
        }
    } else {
        lista = comentariosMemoria
            .filter((c) => c.demandaId === id)
            .map((c) => ({
                id: c.id,
                demandaId: c.demandaId,
                usuarioId: c.usuarioId,
                usuarioNome: usuarios.find((u) => u.id === c.usuarioId)?.nome ?? "Usuário",
                texto: c.texto,
                dataHora: c.dataHora,
            }));
    }

    res.status(200).json(lista);
});

// Adicionar comentario
router.post("/demandas/:id/comentarios", autenticar, async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const { texto } = req.body ?? {};

    const usuarioLogado = (req as any).usuario;
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para adicionar comentários." });
        return;
    }

    // Verifica se a demanda existe (Oracle primeiro, fallback em memória)
    let respId: number | null = null;
    let projetoIdDemanda: number | null = null;
    let demandaEncontrada = false;

    if (oracleDisponível) {
        try {
            const demandaLinhas = await consultar<any>(`SELECT ID, RESPONSAVEL_ID, PROJETO_ID FROM DEMANDAS WHERE ID = :id`, { id });
            if (demandaLinhas.length > 0) {
                respId = demandaLinhas[0].RESPONSAVEL_ID;
                projetoIdDemanda = demandaLinhas[0].PROJETO_ID;
                demandaEncontrada = true;
            }
        } catch {
            // Ignora erro Oracle, tenta memória abaixo
        }
    }

    if (!demandaEncontrada) {
        const demanda = demandas.find((d) => d.id === id);
        if (!demanda) {
            res.status(404).json({ erro: "Demanda nao encontrada" });
            return;
        }
        respId = demanda.responsavelId;
        projetoIdDemanda = demanda.projetoId;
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
    } else if (perfil === "Líder de Projeto") {
        // Líder só pode comentar em demandas de projetos aos quais está vinculado
        const projetosPermitidos = projetosDoUsuario(idUsuario, perfil);
        if (projetoIdDemanda === null || !projetosPermitidos.includes(projetoIdDemanda)) {
            res.status(403).json({ erro: "Você só pode comentar em demandas de projetos aos quais está vinculado." });
            return;
        }
    }

    if (typeof texto !== "string" || texto.trim() === "") {
        res.status(400).json({ erro: "Comentario vazio" });
        return;
    }

    if (oracleDisponível) {
        // Verifica se o usuarioId existe no banco
        try {
            const usuarioLinhas = await consultar<any>(`SELECT ID FROM USUARIOS WHERE ID = :usuarioId`, { usuarioId: idUsuario });
            if (usuarioLinhas.length === 0) {
                res.status(400).json({ erro: "Usuario invalido" });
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
                { id, usuarioId: idUsuario, texto: texto.trim() });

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
    } else {
        // Fallback: adiciona ao array em memória
        const novoId = comentariosMemoria.length > 0
            ? Math.max(...comentariosMemoria.map((c) => c.id)) + 1
            : 1;

        const novoComentario = {
            id: novoId,
            demandaId: id,
            usuarioId: idUsuario,
            texto: texto.trim(),
            dataHora: new Date().toISOString(),
        };

        comentariosMemoria.push(novoComentario);

        res.status(201).json({
            id: novoComentario.id,
            demandaId: novoComentario.demandaId,
            usuarioId: novoComentario.usuarioId,
            texto: novoComentario.texto,
            dataHora: novoComentario.dataHora,
        });
    }
});

// Histórico de alterações de uma demanda
const historicoMemoria: {
    id: number;
    demandaId: number;
    usuarioId: number;
    campoAlterado: string;
    valorAnterior: string | null;
    valorNovo: string | null;
    dataHora: string;
}[] = [];

router.get("/demandas/:id/historico", autenticar, async (req: Request, res: Response) => {
    const id = Number(req.params.id);

    const usuarioLogado = (req as any).usuario;
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para ver o histórico." });
        return;
    }

    // Controle de acesso por perfil (item 2.1 do escopo):
    //   - Membro da Equipe: só histórico de demandas onde é responsável
    //   - Líder de Projeto: só histórico de demandas de projetos vinculados
    const perfil = usuarioLogado.perfil;
    const idUsuario = usuarioLogado.id;

    async function demandaPertenceAoUsuario(demandaId: number): Promise<{ permitido: boolean; projetoId?: number | null }> {
        if (oracleDisponível) {
            try {
                const linhas = await consultar<any>(`SELECT RESPONSAVEL_ID, PROJETO_ID FROM DEMANDAS WHERE ID = :demandaId`, { demandaId });
                if (linhas.length > 0) {
                    return {
                        permitido: linhas[0].RESPONSAVEL_ID === idUsuario,
                        projetoId: linhas[0].PROJETO_ID,
                    };
                }
                // Não encontrou no Oracle, tenta memória abaixo
            } catch {
                // Ignora erro Oracle, tenta memória abaixo
            }
        }
        // Fallback: busca na memória
        const d = demandas.find((x) => x.id === demandaId);
        if (!d) return { permitido: false, projetoId: null };
        return {
            permitido: d.responsavelId === idUsuario,
            projetoId: d.projetoId,
        };
    }

    const acesso = await demandaPertenceAoUsuario(id);

    if (perfil === "Membro da Equipe") {
        if (!acesso.permitido) {
            res.status(403).json({ erro: "Você só pode ver o histórico de demandas das quais é responsável." });
            return;
        }
    } else if (perfil === "Líder de Projeto") {
        const projetosPermitidos = await projetosDoUsuarioComBanco(idUsuario, perfil);
        const vinculadoAoProjeto = acesso.projetoId !== null && acesso.projetoId !== undefined && projetosPermitidos.includes(acesso.projetoId);
        if (!acesso.permitido && !vinculadoAoProjeto) {
            res.status(403).json({ erro: "Você só pode ver o histórico de demandas de projetos aos quais está vinculado." });
            return;
        }
    }

    // Verifica se a demanda existe
    let demandaExiste = false;
    if (oracleDisponível) {
        try {
            const linhas = await consultar<any>(`SELECT ID FROM DEMANDAS WHERE ID = :id`, { id });
            demandaExiste = linhas.length > 0;
        } catch {
            demandaExiste = demandas.some((d) => d.id === id);
        }
    } else {
        demandaExiste = demandas.some((d) => d.id === id);
    }

    if (!demandaExiste) {
        res.status(404).json({ erro: "Demanda não encontrada." });
        return;
    }

    let lista: any[] = [];

    if (oracleDisponível) {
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
            lista = historicoMemoria
                .filter((h) => h.demandaId === id)
                .map((h) => ({
                    id: h.id,
                    demandaId: h.demandaId,
                    usuarioId: h.usuarioId,
                    usuarioNome: usuarios.find((u) => u.id === h.usuarioId)?.nome ?? "Usuário",
                    campoAlterado: h.campoAlterado,
                    valorAnterior: h.valorAnterior,
                    valorNovo: h.valorNovo,
                    dataHora: h.dataHora,
                }));
        }
    } else {
        lista = historicoMemoria
            .filter((h) => h.demandaId === id)
            .map((h) => ({
                id: h.id,
                demandaId: h.demandaId,
                usuarioId: h.usuarioId,
                usuarioNome: usuarios.find((u) => u.id === h.usuarioId)?.nome ?? "Usuário",
                campoAlterado: h.campoAlterado,
                valorAnterior: h.valorAnterior,
                valorNovo: h.valorNovo,
                dataHora: h.dataHora,
            }));
    }

    res.status(200).json(lista);
});

export default router;
