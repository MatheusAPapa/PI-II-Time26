/*
  Matheus Augusto Papa Batista

  Middlewares de autenticação por sessão e autorização por perfil.
*/
import { Request, Response, NextFunction } from "express";

export interface UsuarioAutenticado {
  id: number;
  nome: string;
  email: string;
  perfil: string;
}

// A identidade vem da sessão do servidor (Aula 11), nunca de cabeçalho enviado pelo cliente.
declare module "express-session" {
  interface SessionData {
    usuario?: UsuarioAutenticado;
  }
}

/*
  A sessão já foi validada no login. Aqui só confere se ela existe.
  O perfil guardado na sessão veio do banco no momento do login.
*/
export function autenticar(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const usuario = req.session.usuario;
  if (!usuario) {
    res.status(401).json({ erro: "Você precisa estar logado para acessar este recurso." });
    return;
  }

  (req as any).usuario = usuario;
  next();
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
