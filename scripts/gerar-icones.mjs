/* Gera os PNGs do ícone escuro papel claro no build (v32.1, #7).
   Por quê: o conector GitHub só sobe texto UTF-8 (PNG binário é
   bloqueado/corrompido e o GitHub App não tem permissão de workflows
   neste repo — testado 2026-12-31), então os PNGs vivem como payload
   base64 em scripts/icones-base64.json — mesma rota comprovada no
   Manual (v1.17.5) e na Central (v3.3.5), e mesmo padrão do icon.svg,
   que já embutia o PNG — e nascem byte a byte no dist/ a cada build,
   com SHA-256 conferido antes de escrever. Se o hash não bater, o
   build falha em vez de publicar ícone errado.
   Uso: node scripts/gerar-icones.mjs [destino] */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHA256_ESPERADO = {
  'icon-180.png': '569ae40133b9c26023455c0555d761d1031bab269c4940314af88d9434ac0245',
  'icon-192.png': '8709ec08c151c3e001fd254ced23ecd8dd8b81ff8ef1142852a9f5efb3cb5b3e',
  'icon-512.png': 'eca6490e18b460fd5c7ab56e5853e47d83ae38942a60d74152ce2b1c833a119b',
  'icon-512-maskable.png': '03d242983bc196e922faf746cb39ee2eee1841e6dfb637ffcb837a81a8ccc32f',
};

const aqui = path.dirname(fileURLToPath(import.meta.url));
const destino = process.argv[2] || 'dist';
const payload = JSON.parse(readFileSync(path.join(aqui, 'icones-base64.json'), 'utf8'));
mkdirSync(destino, { recursive: true });
for (const [nome, esperado] of Object.entries(SHA256_ESPERADO)) {
  const b64 = payload[nome];
  if (!b64) throw new Error(`payload sem ${nome} em scripts/icones-base64.json`);
  const bytes = Buffer.from(b64, 'base64');
  if (bytes.subarray(1, 4).toString('ascii') !== 'PNG') {
    throw new Error(`payload de ${nome} não é PNG válido`);
  }
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== esperado) {
    throw new Error(`SHA-256 de ${nome} não confere: ${sha} != ${esperado}`);
  }
  writeFileSync(path.join(destino, nome), bytes);
}
