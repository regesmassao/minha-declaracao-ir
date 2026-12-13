# Minha Declaração de IR

PWA pessoal para controle de preço médio, proventos e blocos da DIRPF, com acompanhamento da carteira.

- Dados guardados só no aparelho (localStorage), com exportar/importar backup em JSON.
- Ferramenta de organização: não substitui o informe de rendimentos da corretora.
- Nuvem (ponte Apps Script/Drive, link+chave só no aparelho): sincronização automática — ao abrir e ao voltar pro app puxa e junta sem apagar; ao mudar algo envia sozinho em ~4s; se falhar, fica "aguardando envio" no topo e tenta de novo ao voltar. Indicador ☁️ no cabeçalho, ao lado da versão.
