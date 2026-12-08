# Editor Alfa — C03: verificação HTTP de produção

Base: b3803142bbad437ea707ad6245b952d63f1a6870.

## Execução independente
Recuperada cópia de execução pelo GitHub após limpeza automática do workspace. Dependências resolvidas por npm install --ignore-scripts --no-audit --no-fund, sem pretender equivalência com lockfile do Builder. Compilação npm run build: aprovada. Permanecem aviso de bundle acima de 500 kB e aviso de script clássico pwa-register.js não empacotado; sua presença no HTTP foi verificada.

Servidor iniciado como subprocesso Node, NODE_ENV=production, PORT=3187, GEMINI_API_KEY vazia. As requisições foram feitas no mesmo processo de teste, eliminando o problema de conectividade entre sessões observado em C01.

| Recurso | HTTP | Content-Type observado |
|---|---|---|
| / | 200 | text/html |
| /manifest.webmanifest | 200 | application/manifest+json |
| /sw.js | 200 | text/javascript |
| /pwa-register.js | 200 | text/javascript |
| /offline.html | 200 | text/html |
| /icons/alfa-192.png | 200 | image/png |
| /icons/alfa-512.png | 200 | image/png |

## Limitação de navegador
Playwright disponível, mas o executável Chromium não está instalado. Tentativa de download retornou conteúdo inválido/truncado (End of central directory record signature not found). Não foi possível validar registro do worker, controle da página, modo offline ou instalação real. Resposta HTTP 200 não equivale a essas validações. Nenhum resultado visual presumido.

## Configuração candidata da Hostinger
- Aplicação Node.js, com build npm run build e inicialização npm start.
- Usar Node 24 compatível com o teste local; confirmar patch e execução na hospedagem.
- NODE_ENV=production e GEMINI_API_KEY via variáveis privadas do painel.
- PORT deve respeitar a plataforma; o código já consulta process.env.PORT.
- Definir endereço final antes do deploy: o código atual tem APIs absolutas na raiz; /editor-alfa exige adaptação coordenada. Não aplicar worker na raiz do site existente sem conferir o escopo.
- Confirmar persistência de data/bibliographic_rag_store.json e backup antes de dados reais.
- Definir acesso dos usuários antes de expor a API com credencial real.

Estado: verificação HTTP aprovada localmente. PWA em navegador, publicação Hostinger, IA real e aceite funcional pendentes. Nenhuma modificação de DNS, hospedagem ou fluxo acadêmico.
