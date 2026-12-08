# Editor Alfa — preparação de implantação Hostinger — C01

## Escopo confirmado
Aplicativo web com PWA no domínio letralfa.com.br, backend na Hostinger e código-base deste repositório. Preservar funções validadas, interface existente e modelo gemini-3-flash-preview. Documento de preparação; não representa implantação, teste aprovado ou homologação.

## Inspeção independente do código
- package.json: build = vite build; start = node server.ts; lint = tsc --noEmit.
- server.ts: utiliza PORT do ambiente (padrão 3000), escuta em 0.0.0.0 e lê GEMINI_API_KEY no servidor.
- NODE_ENV=production habilita publicação de dist; sem essa variável o servidor carrega Vite como middleware de desenvolvimento.
- vite.config.ts não define base para subdiretório. As rotas do servidor incluem /api/gemini/generate e /docs na raiz. O endereço /editor-alfa não está preparado automaticamente por esses arquivos.
- O backend contém fallback para outros modelos, apesar da diretriz de preservação do modelo principal. Não alterado nesta inspeção; exige decisão explícita antes de mudanças.
- Na rota Gemini inspecionada não foi identificada autenticação nem limitação de requisições. Antes de publicação aberta, definir quem pode usar o aplicativo e consumir a credencial do servidor.

## Configuração candidata, sujeita a teste
- Instalação de dependências: npm ci se houver lockfile consistente; caso contrário resolver instalação reproduzível antes da entrega.
- Build: npm run build, com dependências de desenvolvimento disponíveis durante a compilação.
- Inicialização: npm start. A execução direta de server.ts exige verificar a versão exata do Node e todas as construções TypeScript importadas; ainda não homologada.
- Ambiente: NODE_ENV=production e GEMINI_API_KEY configurados no painel. Utilizar PORT fornecida pela plataforma quando disponível. Não versionar o valor da chave.
- Não basta copiar dist para public_html: o backend precisa de uma aplicação Node.js em execução.

## Persistência e isolamento
O RAG existente utiliza arquivo JSON local no diretório data por padrão. Verificar preservação entre reinícios e novas implantações, backups e recuperação antes de dados reais. Não presumir isolamento entre usuários ou sincronização entre dispositivos. A escolha de banco de dados permanece em aberto.

## Sequência de implantação
1. Recuperar cópia completa do repositório em commit fixo e conferir instruções aplicáveis.
2. Instalar dependências e executar testes determinísticos, lint e build, registrando comandos, versões, saídas e commit.
3. Executar em modo production sem credencial real para verificar inicialização e tratamento de erros.
4. Conferir manifesto, service worker, ícones, escopo e atualização do PWA; não declarar instalável antes dessa verificação.
5. Definir endereço de publicação e acesso de usuários com Antonio. Usar ambiente de homologação antes de alterar o site existente.
6. Configurar aplicação Node.js na Hostinger; testar persistência, HTTPS e rotas.
7. Testar Gemini real com credencial configurada de modo privado e registrar o modelo efetivo.
8. Submeter comportamento ao aceite de Antonio. AF1-DIV-001 permanece aguardando_validacao.

## Estado desta entrega
Somente inspeção e documentação. Nenhuma alteração funcional ou de layout. Nenhuma configuração da Hostinger, DNS ou produção foi modificada. Testes não reexecutados nesta etapa.

## Fontes oficiais para configuração da hospedagem
- https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
- https://www.hostinger.com/support/how-to-add-environment-variables-during-node-js-application-deployment/
