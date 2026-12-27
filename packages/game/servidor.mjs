// Servidor simples: entrega o jogo para o computador e para a rede de casa.
import { createServer } from 'node:http';
import { watch } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PORTA = Number(process.env.PORT) || 8080;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
// Só estes caminhos são entregues; o resto da pasta fica invisível na rede.
const PERMITIDOS = /^(?!.*\.\.)\/(index\.html|estilo\.css|src\/([\w-]+\/)*[\w.-]+\.js|vendor\/[\w.-]+\.js)$/;

// Aviso de novidade: quando um arquivo do jogo muda, as telas abertas ficam sabendo.
const telas = new Set();
async function versao() {
  const entradas = await readdir(path.join(RAIZ, 'src'), { recursive: true, withFileTypes: true });
  const arquivos = [
    path.join(RAIZ, 'index.html'),
    path.join(RAIZ, 'estilo.css'),
    ...entradas.filter((e) => e.isFile()).map((e) => path.join(e.parentPath ?? e.path, e.name)),
  ];
  const datas = await Promise.all(arquivos.map(async (a) => (await stat(a)).mtimeMs));
  return Math.max(...datas);
}
let espera;
const avisar = () => {
  clearTimeout(espera);
  espera = setTimeout(async () => {
    try { const v = await versao(); telas.forEach((t) => t.write(`data: ${v}\n\n`)); } catch { avisar(); }
  }, 1000);
};
watch(path.join(RAIZ, 'src'), { recursive: true }, avisar);
watch(RAIZ, (_, nome) => { if (nome === 'index.html' || nome === 'estilo.css') avisar(); });
setInterval(() => telas.forEach((t) => t.write(': oi\n\n')), 20000);

createServer(async (req, res) => {
  const rota = req.url.split('?')[0];
  if (rota === '/novidades') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write(`retry: 2000\ndata: ${await versao()}\n\n`);
    telas.add(res);
    req.on('close', () => telas.delete(res));
    return;
  }
  const arquivo = rota === '/' ? '/index.html' : rota;
  if (!PERMITIDOS.test(arquivo)) return res.writeHead(404).end('Não encontrado');
  try {
    const dados = await readFile(path.join(RAIZ, arquivo));
    res.writeHead(200, {
      'Content-Type': `${TIPOS[path.extname(arquivo)]}; charset=utf-8`,
      'Cache-Control': 'no-cache',
    });
    res.end(dados);
  } catch {
    res.writeHead(404).end('Não encontrado');
  }
}).listen(PORTA, () => {
  console.log(`Neste computador:  http://localhost:${PORTA}`);
  for (const lista of Object.values(networkInterfaces()))
    for (const r of lista)
      if (r.family === 'IPv4' && !r.internal) console.log(`iPad ou Android:   http://${r.address}:${PORTA}`);
});
