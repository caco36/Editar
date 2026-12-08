# Correção R39 — Preservação dos backups (V001)

Base: main, commit 757723b2069cc5cc2a99506107b403e9207c82c3.

## Defeito
Salvar e restaurar faziam cópias superficiais. Objetos e listas internos eram compartilhados entre o projeto ativo e o backup, permitindo alterar versões anteriores em memória e persistir essa alteração em salvamentos posteriores.

## Correção
StorageService.snapshotState cria uma cópia independente usando a mesma representação JSON já empregada na persistência. Ela é usada ao salvar na biblioteca, restaurar um backup e sanitizar um rascunho carregado. O formato e as chaves do armazenamento continuam compatíveis.

## Verificação
Comando: node test_backup_snapshots.mjs (Node 24.22.1).
O teste falha com o StorageService original na preservação do Backup A.
Com a correção, passa ao salvar B, restaurar A, executar uma migração simulada pela dependência do método real, editar C, salvar novamente e recarregar a biblioteca. Verifica objetos, listas, histórico e conteúdo persistido.

O teste executa o corpo real de App.loadFromLibrary extraído do arquivo, com dependências externas substituídas por funções controladas. Não inicializa a interface, não chama IA e não substitui um teste completo de navegação. 
Validação complementar:
- npm run lint: aprovado (tsc --noEmit).
- npm run build: aprovado. Avisos sobre pwa-register.js sem type=module e tamanho do bundle; não impedem a compilação e ficam fora do escopo R39.
- node test_backup_integration.mjs: aprovado. Carrega App e suas dependências reais via esbuild (dependência do Vite), chama App.loadFromLibrary sem iniciar a interface, modifica o projeto restaurado e verifica a integridade do backup e a inicialização de sessão legada.

Navegação visual em navegador não foi executada. Os testes não fazem chamadas à IA.

## Limites
Não recupera versões já sobrescritas anteriormente. Tratamento de quota, armazenamento corrompido, identificadores de backup e segurança de renderização ficam fora desta correção. Nenhuma mudança de modelo, prompt, layout ou configuração de hospedagem.

## Validação dos controles em DOM simulado
`node test_backup_dom.mjs` aprovado com jsdom 31.0.0. Usa os elementos do index.html, o setup real de App e cliques nos controles de salvar, carregar e excluir. Confirma listagem, limpeza do nome, restauração, independência do conteúdo e persistência após exclusão. Nenhuma chamada de rede. Relógio controlado evita colisões de IDs interferindo no teste; a geração de IDs permanece fora do escopo R39.

Reprodução: `npm install` e `npm run test:backup`. jsdom é dependência apenas de desenvolvimento. Este teste não verifica pixels, layout ou comportamento de um navegador gráfico.
