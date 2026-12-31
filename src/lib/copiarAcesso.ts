/* Copiar/colar por campo (v32.8, #22): quadradinhos ao lado de cada
   campo copiam/colam SO aquele campo, sem exibir. (v32.6 montava
   link+chave juntos no botao grande removido a pedido do Reges.)
   O valor nunca vai para console, tela ou backup — só para a área de
   transferência, quando o dono toca no botão. Tratar como senha. */

export function textoAcessoNuvem(url: string, key: string): string {
  const u = url.trim();
  const k = key.trim();
  if (!u || !k) return '';
  return [
    'Acesso da nuvem do Meu IR (Salro) — inclui a chave secreta, trate como senha:',
    `- Link do script: ${u}`,
    `- Chave secreta: ${k}`,
    'Cole só onde confiar. Nunca compartilhe em grupo ou rede social.'
  ].join('\n');
}

export async function copiarTexto(texto: string): Promise<boolean> {
  if (!texto) return false;
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    /* área de transferência moderna indisponível: tenta o caminho antigo */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = texto;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function colarTexto(): Promise<string | null> {
  try {
    const t = await navigator.clipboard.readText();
    return t ? t.trim() : '';
  } catch {
    /* leitura da area de transferencia negada/indisponivel (iOS pede
       permissao): quem chama orienta colar manualmente no campo */
    return null;
  }
}
