// Daniel de Castro
import { Router } from "express";
import { demandas, usuarios } from "../data/dados";
// Rotas de Detalhes da Demanda
const router = Router();

// Comentarios armazenados em memoria
const comentarios: {
    id: number;
    demandaId: number;
    usuarioId: number;
    texto: string;
    dataHora: string;
}[] = [];

// Buscar demanda pelo ID
router.get("/demandas/:id", (req, res) => {
    const id = Number(req.params.id);
    const demanda = demandas.find(d => d.id === id);

    if (!demanda) {
        res.status(404).json({ erro: "Demanda nao encontrada" });
        return;
    }

    res.status(200).json(demanda);
});

// Listar comentarios de uma demanda
router.get("/demandas/:id/comentarios", (req, res) => {
    const id = Number(req.params.id);
    const demanda = demandas.find(d => d.id === id);

    if (!demanda) {
        res.status(404).json({ erro: "Demanda nao encontrada" });
        return;
    }
    const lista = comentarios.filter(c => c.demandaId === id);
    res.status(200).json(lista);
});

// Adicionar comentario
router.post("/demandas/:id/comentarios", (req, res) => {
    const id = Number(req.params.id);
    const { usuarioId, texto } = req.body ?? {};

    const demanda = demandas.find(d => d.id === id);

    if (!demanda) {
        res.status(404).json({ erro: "Demanda nao encontrada" });
        return;
    }

    if (typeof texto !== "string" || texto.trim() === "") {
        res.status(400).json({ erro: "Comentario vazio" });
        return;
    }

    const usuario = usuarios.find(u => u.id === usuarioId);

    if (!usuario) {
        res.status(400).json({ erro: "Usuario invalido" });
        return;
    }

    const comentario = {
        id: comentarios.length + 1,
        demandaId: id,
        usuarioId,
        texto: texto.trim(),
        dataHora: new Date().toISOString()
    };

    comentarios.push(comentario);

    res.status(201).json(comentario);
});

export default router;