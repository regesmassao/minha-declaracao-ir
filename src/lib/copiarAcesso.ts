/* Copiar acesso (v32.6): monta o texto link+chave e copia sem exibir.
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
