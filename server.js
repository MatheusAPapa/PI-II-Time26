const http = require('http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Servidor rodando! 🚀');
});

server.listen(3000, () => {
  console.log('Servidor no ar em http://PI-II-Time26');
});