// Daniel de Castro
import { Router, Request, Response } from "express";
import { consultar } from "../data/conexao";
import { oracleDisponível } from "../BD";
import { demandas, usuarios } from "../data/dados";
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

// Função auxiliar: pega o usuário logado pelo cabeçalho x-usuario-id
// Se não encontrar, retorna null. Usa Oracle ou memória.
async function obterUsuarioLogado(req: Request) {
    const usuarioId = req.headers["x-usuario-id"]
        ? Number(req.headers["x-usuario-id"])
        : null;

    if (!usuarioId) return null;

    if (oracleDisponível) {
        try {
            const linhas = await consultar<any>(`SELECT ID, NOME, PERFIL FROM USUARIOS WHERE ID = ${usuarioId}`);
            return linhas[0] || null;
        } catch {
            // Fallback: usa memória
            return usuarios.find((u) => u.id === usuarioId) || null;
        }
    } else {
        return usuarios.find((u) => u.id === usuarioId) || null;
    }
}

// Buscar demanda pelo ID
router.get("/demandas/:id", async (req: Request, res: Response) => {
    const id = Number(req.params.id);

    // Verifica se o usuário está logado
    const usuarioLogado = await obterUsuarioLogado(req);
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para ver os detalhes da demanda." });
        return;
    }

    let demanda: any = null;

    if (oracleDisponível) {
        try {
            const linhas = await consultar<any>(`
                SELECT ID, TITULO, DESCRICAO, TIPO, PRIORIDADE, STATUS,
                       PROJETO_ID, RESPONSAVEL_ID,
                       TO_CHAR(DATA_CRIACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_CRIACAO,
                       TO_CHAR(DATA_ATUALIZACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DATA_ATUALIZACAO,
                       TO_CHAR(PRAZO, 'YYYY-MM-DD') AS PRAZO
                      FROM DEMANDAS
                     WHERE ID = ${id}`);
            demanda = linhas[0];
        } catch {
            // Fallback: busca na memória
            demanda = demandas.find((d) => d.id === id) || null;
        }
    } else {
        demanda = demandas.find((d) => d.id === id) || null;
    }

    if (!demanda) {
        res.status(404).json({ erro: "Demanda nao encontrada" });
        return;
    }

    // Membro da Equipe só pode ver demandas onde ele é o responsável
    const perfil = oracleDisponível ? usuarioLogado.PERFIL : usuarioLogado.perfil;
    const idUsuario = oracleDisponível ? usuarioLogado.ID : usuarioLogado.id;
    const respId = demanda.RESPONSAVEL_ID ?? demanda.responsavelId;

    if (perfil === "Membro da Equipe" && respId !== idUsuario) {
        res.status(403).json({ erro: "Você só pode ver detalhes de demandas das quais é responsável." });
        return;
    }

    res.status(200).json(demanda);
});

// Listar comentarios de uma demanda
router.get("/demandas/:id/comentarios", async (req: Request, res: Response) => {
    const id = Number(req.params.id);

    // Verifica se a demanda existe
    let demandaExiste = false;

    if (oracleDisponível) {
        try {
            const demandaLinhas = await consultar<any>(`SELECT ID FROM DEMANDAS WHERE ID = ${id}`);
            demandaExiste = demandaLinhas.length > 0;
        } catch {
            demandaExiste = demandas.some((d) => d.id === id);
        }
    } else {
        demandaExiste = demandas.some((d) => d.id === id);
    }

    if (!demandaExiste) {
        res.status(404).json({ erro: "Demanda nao encontrada" });
        return;
    }

    // Verifica se o usuário está logado
    const usuarioLogado = await obterUsuarioLogado(req);
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para ver os comentários." });
        return;
    }

    // Membro da Equipe só pode ver comentários de demandas onde é responsável
    const perfil = oracleDisponível ? usuarioLogado.PERFIL : usuarioLogado.perfil;
    const idUsuario = oracleDisponível ? usuarioLogado.ID : usuarioLogado.id;

    if (perfil === "Membro da Equipe") {
        if (oracleDisponível) {
            try {
                const demanda = await consultar<any>(`SELECT RESPONSAVEL_ID FROM DEMANDAS WHERE ID = ${id}`);
                if (demanda[0].RESPONSAVEL_ID !== idUsuario) {
                    res.status(403).json({ erro: "Você só pode ver comentários de demandas das quais é responsável." });
                    return;
                }
            } catch {
                // Se falhar, permite ver (fallback permissivo)
            }
        } else {
            const demanda = demandas.find((d) => d.id === id);
            if (demanda && demanda.responsavelId !== idUsuario) {
                res.status(403).json({ erro: "Você só pode ver comentários de demandas das quais é responsável." });
                return;
            }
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
                     WHERE C.DEMANDA_ID = ${id}
                     ORDER BY C.DATA_HORA ASC`);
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
router.post("/demandas/:id/comentarios", async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const { usuarioId, texto } = req.body ?? {};

    // Verifica se a demanda existe
    let respId: number | null = null;

    if (oracleDisponível) {
        try {
            const demandaLinhas = await consultar<any>(`SELECT ID, RESPONSAVEL_ID FROM DEMANDAS WHERE ID = ${id}`);
            if (demandaLinhas.length === 0) {
                res.status(404).json({ erro: "Demanda nao encontrada" });
                return;
            }
            respId = demandaLinhas[0].RESPONSAVEL_ID;
        } catch {
            const demanda = demandas.find((d) => d.id === id);
            if (!demanda) {
                res.status(404).json({ erro: "Demanda nao encontrada" });
                return;
            }
            respId = demanda.responsavelId;
        }
    } else {
        const demanda = demandas.find((d) => d.id === id);
        if (!demanda) {
            res.status(404).json({ erro: "Demanda nao encontrada" });
            return;
        }
        respId = demanda.responsavelId;
    }

    // Verifica se o usuário está logado
    const usuarioLogado = await obterUsuarioLogado(req);
    if (!usuarioLogado) {
        res.status(401).json({ erro: "Você precisa estar logado para adicionar comentários." });
        return;
    }

    const perfil = oracleDisponível ? usuarioLogado.PERFIL : usuarioLogado.perfil;
    const idUsuario = oracleDisponível ? usuarioLogado.ID : usuarioLogado.id;

    // Se não é Admin nem Líder, só pode comentar em demandas onde é responsável
    if (perfil !== "Administrador" && perfil !== "Líder de Projeto") {
        if (respId !== idUsuario) {
            res.status(403).json({ erro: "Você só pode comentar em demandas das quais é responsável." });
            return;
        }
        // O usuarioId enviado deve ser o próprio usuário logado
        if (usuarioId !== idUsuario) {
            res.status(403).json({ erro: "Você só pode comentar como você mesmo." });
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
            const usuarioLinhas = await consultar<any>(`SELECT ID FROM USUARIOS WHERE ID = ${usuarioId}`);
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
                VALUES (${id}, ${usuarioId}, '${texto.trim()}', SYSDATE)`);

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
            usuarioId,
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

export default router;