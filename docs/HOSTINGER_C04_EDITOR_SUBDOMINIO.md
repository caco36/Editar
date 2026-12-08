# Editor Alfa — implantação C04 em subdomínio

## Decisão de Antonio
Endereço aprovado: https://editor.letralfa.com.br. O site principal letralfa.com.br permanece separado. A aplicação será servida na raiz do subdomínio, mantendo APIs /api e recursos relativos do PWA. Esta decisão substitui a alternativa de implantação em /editor-alfa; não indica DNS ou publicação já realizados.

## Configuração para revisão no painel
| Campo | Valor |
|---|---|
| Origem | Repositório privado caco36/EDITOR-ALFA |
| Branch | main; registrar o commit efetivamente publicado |
| Diretório do projeto | Raiz do repositório |
| Tipo | Backend Express/Node.js; não publicar apenas como frontend Vite |
| Node | 24.x; verificar versão patch disponível |
| Build | npm run build |
| Inicialização | npm start |
| Arquivo de entrada | server.ts, se solicitado; execução direta verificada localmente em Node 24.22.1 |
| Saída frontend | dist; manter fontes backend e dependências no ambiente de execução |
| NODE_ENV | production |
| GEMINI_API_KEY | Configurar privadamente no painel; nunca no GitHub ou chat |
| PORT | Respeitar valor atribuído pela plataforma; código já consulta a variável |
| Domínio | editor.letralfa.com.br |

Dependências de desenvolvimento devem estar disponíveis na fase de build. O backend deve continuar ativo após o build; subir somente dist não disponibiliza Gemini nem RAG.

## Sequência operacional
1. No hPanel, Sites -> Criar/Adicionar site -> Aplicação web Node.js.
2. Importar repositório Git e autorizar Hostinger para acessar o repositório privado correto.
3. Conferir configuração acima e política de implantação automática antes de novos pushes.
4. Preferir prévia de homologação sem chave real até definir controle de acesso à API e validar persistência do RAG.
5. Associar editor.letralfa.com.br ao aplicativo usando as instruções do painel. Não copiar por suposição IP/registro do site principal. Conferir ausência de registro DNS conflitante e HTTPS válido.
6. Verificar página principal, manifesto, /sw.js e ícones. Em navegador verificar registro/escopo do worker e tela sem conexão. Não considerar HTTP 200 como prova de instalação.
7. Confirmar armazenamento persistente e backups de data/bibliographic_rag_store.json antes de inserir dados reais.
8. Configurar acesso autorizado e credencial Gemini no ambiente privado; então realizar teste real com registro do modelo efetivo.
9. Disponibilizar link no site principal após homologação.

## Limites atuais
Não há conexão Hostinger disponível nas ferramentas desta sessão; nenhuma alteração foi feita em DNS, SSL, hPanel ou ambiente de produção. Dados de FTP previamente fornecidos em imagem não equivalem a credencial ou sessão de implantação. Não foi presumido acesso público, sistema de contas ou aceite funcional. O PWA C02 possui tela offline informativa; não oferece edição offline.

## Referência oficial conferida
https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/
