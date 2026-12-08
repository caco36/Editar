# Editor Alfa — verificação independente C01

Base consultada: df00e69eaefffaeea33449c33376809315b33907.

## Ambiente e escopo
Node v24.22.1. Recuperados 65 arquivos textuais para execução; excluídos artefatos históricos, imagens, bun.lock e parte da documentação estática. Esta é uma cópia de teste, não clone integral nem pacote final de distribuição. npm install --ignore-scripts --no-audit --no-fund resolveu dependências sem lockfile npm preexistente. tsx instalado apenas no ambiente local de teste; package.json remoto não modificado. Portanto a resolução de dependências não reproduz necessariamente a do Builder.

## Resultados observados
| Verificação | Resultado |
|---|---|
| npm run lint | Aprovado, exit 0 |
| npm run build | Aprovado, exit 0; aviso de bundle acima de 500 kB |
| node --import tsx test_af1_div001.ts | Aprovado: 8/8 baterias, zero chamadas reais de IA |
| node --import tsx test_div001.ts | Aprovado: 12/12 |
| node --import tsx test_modulo1_identidade_e2e.ts | Aprovado: 5/5 com simulações |
| node --import tsx test_error_management.ts | Aprovado: 9/9 |
| node --import tsx test_rag_fases1e2.ts | Aprovado com dados de teste |
| node --import tsx test_div002.ts --only=det | Incompleto: DET-01 a DET-08 aprovados; falhou na verificação do arquivo de evidência do subprocesso, linha 2456 |
| Inicialização production | Processo emitiu Server listening on http://0.0.0.0:3187; chamada HTTP separada não conectou (curl exit 7). Disponibilidade HTTP não comprovada |

## Limitação de execução DIV-002
A invocação via npx tsx falhou neste ambiente ao criar pipe IPC (/tmp/tsx-0/17.pipe, EPERM). A alternativa node --import tsx permitiu executar cinco suítes com sucesso. A DIV-002 ainda invoca npx tsx internamente para simular falha e persistir evidência; a etapa não produziu o arquivo esperado. Não classificar isso como regressão funcional comprovada, nem declarar a suíte integralmente aprovada. Nenhum teste foi alterado para contornar a asserção.

## PWA e publicação
Não há manifesto nem service worker na árvore de arquivos consultada ou referência de registro nos pontos de entrada inspecionados. A base ainda precisa receber esses componentes antes de ser apresentada como PWA instalável. A execução HTTP, teste visual, persistência na Hostinger, autenticação, endereço definitivo e chamadas Gemini reais continuam pendentes. Nenhum deploy realizado. AF1-DIV-001 permanece aguardando_validacao e não houve aceite presumido.
