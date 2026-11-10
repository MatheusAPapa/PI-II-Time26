/**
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

// Lê as variáveis do .env (credenciais do Oracle e porta do servidor).
import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
// Libera o acesso do frontend (aberto no navegador) à API.
import cors from "cors";
// Pool de conexões com o Oracle (padrão da Aula 10).
import { initPool, closePool } from "./BD";

import dashboardRoutes from "./routes/dashboard.routes";
import detalhesdemanda from "./routes/detalhesdemanda.routes";
import cadastroDemandaRouter from "./routes/cadastroedição.routes";
import loginRoutes from "./routes/login.routes";
import demandasRoutes from "./routes/demandas.routes";

// Cria a aplicação Express.
const app = express();

// Ensina o Express a ler o corpo (body) das requisições em JSON.
app.use(express.json());

// Permite que o frontend chame a API sem erro de CORS.
app.use(cors());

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
    _next: NextFunction
  ) => {
    // Se o erro já traz um status, usa; senão, 500.
    const status = err.status ?? 500;

    const mensagem =
      status === 400
        ? "Requisição inválida: verifique o JSON enviado."
        : "Erro interno do servidor.";

    res.status(status).json({ erro: mensagem });
  }
);

// Inicialização do servidor

// Conecta ao Oracle antes de subir o servidor. Se o banco não estiver
// disponível, initPool() não lança erro: ele apenas marca o fallback em
// memória, então o servidor sobe do mesmo jeito.
async function iniciarServidor(): Promise<void> {
  await initPool();

  app.listen(PORTA, () => {
    console.log(`Servidor rodando em http://localhost:${PORTA}`);
  });
}

iniciarServidor();

// Fecha o pool do Oracle quando o servidor é encerrado (Ctrl+C ou término).
async function encerrarServidor(): Promise<void> {
  await closePool();
  console.log("Pool de conexões encerrado.");
  process.exit(0);
}

process.on("SIGINT", encerrarServidor);
process.on("SIGTERM", encerrarServidor);
