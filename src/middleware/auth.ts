import { Request, Response, NextFunction } from "express";
import { usuarios } from "../data/dados";
import { consultar } from "../data/conexao";
import { oracleDisponível } from "../BD";

export interface UsuarioAutenticado {
  id: number;
  nome: string;
  email: string;
  perfil: string;
}

/*
  Middleware de autenticação.
  Extrai o ID do usuário do cabeçalho x-usuario-id, busca o usuário
  (Oracle ou memória) e anexa em req.usuario.
  Se não houver cabeçalho ou usuário não encontrado, retorna 401.
*/
export function autenticar(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const usuarioId = req.headers["x-usuario-id"]
    ? Number(req.headers["x-usuario-id"])
    : null;

  if (!usuarioId) {
    res.status(401).json({ erro: "Você precisa estar logado para acessar este recurso." });
    return;
  }

  async function carregar() {
    if (oracleDisponível) {
      try {
        const linhas = await consultar<any>(
          `SELECT ID, NOME, EMAIL, PERFIL FROM USUARIOS WHERE ID = :usuarioId`,
          { usuarioId }
        );
        if (linhas.length === 0) {
          res.status(401).json({ erro: "Usuário não encontrado." });
          return;
        }
        const u = linhas[0];
        (req as any).usuario = {
          id: u.ID,
          nome: u.NOME,
          email: u.EMAIL,
          perfil: u.PERFIL,
        };
        next();
        return;
      } catch {
        // Fallback para memória abaixo
      }
    }

    const u = usuarios.find((x) => x.id === usuarioId);
    if (!u) {
      res.status(401).json({ erro: "Usuário não encontrado." });
      return;
    }
    (req as any).usuario = {
      id: u.id,
      nome: u.nome,
      email: u.email,
      perfil: u.perfil,
    };
    next();
  }

  // Dispara a carga assíncrona; o next() é chamado dentro de carregar().
  void carregar();
}

/*
  Middleware de autorização por perfil.
  Recebe um ou mais perfis permitidos. Se o usuário logado não tiver
  um dos perfis, retorna 403.
  Deve ser usado APÓS o middleware autenticar.
*/
export function autorizar(...perfisPermitidos: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const usuario = (req as any).usuario as UsuarioAutenticado | undefined;
    if (!usuario) {
      res.status(401).json({ erro: "Usuário não autenticado." });
      return;
    }
    if (!perfisPermitidos.includes(usuario.perfil)) {
      res.status(403).json({
        erro: `Acesso restrito aos perfis: ${perfisPermitidos.join(", ")}.`,
      });
      return;
    }
    next();
  };
}

/*
  Devolve o usuário autenticado anexado ao req pelo middleware autenticar.
*/
export function obterUsuarioReq(req: Request): UsuarioAutenticado | null {
  const u = (req as any).usuario;
  return u ?? null;
}
