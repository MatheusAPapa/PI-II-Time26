/*
 Rafael Salazar Ahumada Comitre4

 Descrição:
 Ponto de entrada do backend. Este arquivo:
 1. cria o servidor Express;
 2. registra as rotas de cada integrante;
 3. padroniza as respostas de erro em JSON (404 e erros inesperados);
 4. inicia o servidor em uma porta.
 
 Códigos HTTP usados:
 200 -> sucesso na consulta        201 -> registro criado
 400 -> dados inválidos            401 -> credenciais inválidas
 404 -> registro ou rota não encontrada
 */

import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import session from "express-session";
import cors from "cors";
import { initPool, closePool } from "./BD";
import path from "path";

import dashboardRoutes from "./routes/dashboard.routes";
import detalhesdemanda from "./routes/detalhesdemanda.routes";
import cadastroDemandaRouter from "./routes/cadastroedição.routes";
import loginRoutes from "./routes/login.routes";
import demandasRoutes from "./routes/demandas.routes";

// Segredo obrigatório para assinar o cookie da sessão (Aula 11).
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET || SESSION_SECRET === "COLE_AQUI_O_SEGREDO_ALEATORIO") {
    throw new Error("Defina SESSION_SECRET no .env do backend antes de iniciar.");
}

// Cria a aplicação Express.
const app = express();

// Uma sessão por navegador, reconhecida pelo cookie portal.sid.
app.use(session({
    name: "portal.sid",
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false, // HTTP local; em produção usar HTTPS e secure: true.
        maxAge: 30 * 60 * 1000,
    },
}));

// Permite o servidor ler corpos JSON nas requisições (ex: POST /demandas)
app.use(express.json());

// Permite que o frontend (abrir no navegador direto) chame a API sem erro de CORS
app.use(cors());

// Digitar a URL de uma página direto no navegador também passa pela sessão.
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path.endsWith(".html") && req.path !== "/telaLogin.html" && !req.session.usuario) {
    res.redirect("/telaLogin.html");
    return;
  }
  next();
});

// Serve arquivos estáticos do frontend (HTML, CSS, JS)
// maxAge: 0 e etag: false desabilitam o cache do navegador, evitando respostas 304
app.use("/css", express.static(path.join(process.cwd(), "../frontend/css"), {
  maxAge: 0,
  etag: false
}));
app.use("/js", express.static(path.join(process.cwd(), "../frontend/js"), {
  maxAge: 0,
  etag: false
}));
app.use(express.static(path.join(process.cwd(), "../frontend/html"), {
  maxAge: 0,
  etag: false
}));

// Porta onde o servidor vai escutar. Usa a variável de ambiente PORT, caso contrário, usa 3000.
const PORTA = Number(process.env.PORT) || 3000;

// Rotas

// app.use("/caminho", router) coloca todas as rotas do router sob esse prefixo.
app.use("/dashboard", dashboardRoutes);
app.use(detalhesdemanda);
app.use(cadastroDemandaRouter);
app.use(loginRoutes);
app.use("/demandas", demandasRoutes);

// Tratamento de rota inexistente (404)

// Este middleware fica DEPOIS de todas as rotas. Se a requisição chegou até aqui, nenhuma rota anterior respondeu, então o endereço não existe.
// Sem ele, o Express devolveria uma página HTML em vez de JSON.
app.use((req: Request, res: Response) => {
  res.status(404).json({
    erro: `Rota não encontrada: ${req.method} ${req.originalUrl}`,
  });
});

// Tratamento de erros inesperados

// O Express reconhece um middleware de erro pelos 4 parâmetros (err, req, res, next).
app.use(
  (
    err: Error & { status?: number },
    _req: Request,
    res: Response,
    _next: NextFunction,
  ) => {
    // Log do erro real para debug
    console.error("Erro capturado pelo middleware global:", err.message);
    console.error("Stack:", err.stack);

    // Se o erro já traz um status, usa; senão, 500.
    const status = err.status ?? 500;

    const mensagem =
      status === 400
        ? "Requisição inválida: verifique o JSON enviado."
        : "Erro interno do servidor.";

    res.status(status).json({ erro: mensagem });
  },
);

// Inicialização do servidor

// Conecta ao OracleDB antes de subir o servidor
initPool()
  .then(() => {
    console.log("Pool do OracleDB conectado com sucesso.");
  })
  .catch((erro) => {
    console.error("Erro ao conectar ao OracleDB:", erro.message);
    process.exit(1);
  });

app.listen(PORTA, () => {
  console.log(`Servidor rodando em http://localhost:${PORTA}`);
});

// Fecha o pool do Oracle quando o servidor é encerrado (Ctrl+C ou término)
process.on("SIGINT", async () => {
  console.log("\nEncerrando servidor e fechando pool do OracleDB...");
  await closePool();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  console.log("\nEncerrando servidor e fechando pool do OracleDB...");
  await closePool();
  process.exit(0);
});