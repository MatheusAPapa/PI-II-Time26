// Rafael Salazar Ahumada Comitre

//Ponto de entrada do backend do projeto. Cria um servidor HTTP básico 
import http, { IncomingMessage, ServerResponse } from 'http';

// Cria o servidor HTTP.
const server = http.createServer((req: IncomingMessage, res: ServerResponse) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Servidor rodando!');
});

//Porta do servidor
console.log(`Servidor no ar em http://PI-II-Time-26`);