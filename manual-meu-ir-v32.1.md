# Manual — Meu IR v32.1 (ícone escuro papel claro)

Atualizado: 2026-12-31. Mudança só de ícone/aparência do atalho;
nenhuma função, conta ou dado mudou. Seus dados continuam neste
aparelho, do mesmo jeito (nada foi apagado nem migrado).

## O que mudou
- Ícone novo na tela inicial: fundo escuro `#090E1C`, isotipo Salro
  em papel claro `#FFF8EC` e a faísca verde-pinheiro `#0B7A55`
  (a cor do Meu IR), igual ao exemplo dos 6 ícones aprovado.
- Vale para: atalho do iPhone (180), ícone do Android/PWA
  (192 e 512), ícone adaptável/maskable (512, com respiro maior)
  e o favicon da aba do navegador.
- A cor da barra/tema do app instalado acompanha o fundo escuro.
- Versão exibida no rodapé e em Ajustes: 32.1. Cache do app
  renovado (`mdi-pwa-v32-1-icone-escuro`) para o ícone novo entrar.

## Se o ícone antigo continuar na tela inicial (iPhone)
1. Abra o app uma vez com internet (ele baixa a versão nova).
2. Se o atalho seguir com o ícone velho, apague só o atalho da
   tela inicial e adicione de novo pelo Safari
   (Compartilhar → Adicionar à Tela de Início).
3. Apagar o atalho não apaga seus dados do app neste aparelho;
   mesmo assim, se tiver backup exportado, guarde-o como sempre.

## Como o ícone novo chega (nota técnica)
- Os arquivos do ícone (180, 192, 512 e maskable) nascem a cada
  publicação do app a partir de `scripts/icones-base64.json`, com
  conferência de integridade (SHA-256) no build — mesma rota já
  usada no Manual e na Central. Para você, nada muda: o ícone
  aparece no atalho como descrito acima.

## O que não mudou
- Telas, contas, preço médio, proventos, blocos da DIRPF, ciclo
  16–15, gate pago e dados locais: tudo igual à v32.
- Os ícones antigos (`IMG_6761/62/63.png`) ficam no repositório
  até uma limpeza aprovada; o app não os usa mais.
