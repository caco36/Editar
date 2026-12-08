# Editor Alfa — Checklist de próximas atualizações

Registro inicial em 18/11/2026. Fonte: checklist fornecido por Antonio neste chat.

Documento de acompanhamento para atualizar conforme concluímos a Fase 3 (Editor), preservando as cinco prioridades e sua ordem original. Cada ferramenta será construída separadamente e integrada gradualmente, conforme o planejamento fornecido.

As descrições do estado atual do aplicativo e das promessas comerciais abaixo foram trazidas no checklist. Seu registro não comprova auditoria técnica, implementação ou validação desses pontos. Todos os itens entram como planejados, com execução e validação a registrar conforme as entregas.

## Controle consolidado

| Prioridade | Finalidade | Itens | Estado inicial |
|---|---|---|---|
| 1 | Fundação — Autenticação, Dados na Nuvem e Trava no Servidor | 4 | Planejado |
| 2 | Pagamentos, Planos e Captação Comercial | 3 | Planejado |
| 3 | Fechamento Ponta a Ponta do Editor Alfa — Fases 3 e 4 | 5 | Planejado |
| 4 | Integração Incremental das Ferramentas Separadas — Hub Interno | 7 | Planejado |
| 5 | Operação, Afiliados, Serviços Humanos e Qualidade | 4 | Planejado |

## Prioridade 1 — Fundação — Autenticação, Dados na Nuvem e Trava no Servidor

### 1.1 — Substituir Login Mock por Autenticação Real

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Trocar o estado simulado no navegador por login real (e-mail/senha e/ou Google) com validação de sessão no backend.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 1.2 — Banco de Dados na Nuvem

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Migrar os dados que hoje ficam apenas no navegador (localStorage) para um banco persistente: contas de usuários e perfil acadêmico; projetos, rascunhos e biblioteca de backups do Editor Alfa; leads capturados nas abas Recursos (Lista VIP 50%) e Parcerias (Afiliados / Trabalhe Conosco).

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 1.3 — Trava Real de Assinatura no Backend

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Fazer o servidor (server.ts e rotas do RAG) exigir token autenticado e assinatura ativa antes de chamar a API do Gemini, evitando gasto de cota por usuários não pagantes.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 1.4 — Contrato Padrão de SSO / Integração Modular

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Definir como o Portal Letra Alfa envia o usuário logado (token de sessão) e os dados do projeto (tema, sumário, capítulos) para cada nova ferramenta construída fora do Editor.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

## Prioridade 2 — Pagamentos, Planos e Captação Comercial

### 2.1 — Gateway de Pagamento e Webhooks

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Integrar provedor (Stripe, Mercado Pago ou Asaas) para checkout, renovação recorrente e liberação automática da assinatura ativa.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 2.2 — Motor de Cupons e Regras de Plano

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Suporte ao desconto vitalício de 50% (prometido na Lista VIP) e controle de limites por plano (ex.: cota de gerações por mês).

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 2.3 — Automação dos Leads de Marketing

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Conectar o formulário VIP, "Seja um Afiliado" e "Trabalhe Conosco" a um serviço de e-mail marketing / CRM / notificação (em vez de salvar só localmente).

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

## Prioridade 3 — Fechamento Ponta a Ponta do Editor Alfa — Fases 3 e 4

### 3.1 — Fase 3 Completa — Escrita em Blocos TSAC

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Evoluir o gerador de texto do editor (que hoje gera um parágrafo por vez) para redação completa orientada pela matriz, com ações de Expandir, Reduzir e costura com as citações pré-alocadas.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 3.2 — Preenchimento Automático da Seção Referências

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Sincronizar automaticamente as referências NBR 6023 validadas no Orchestrator/RAG direto para a aba Referências do Editor.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 3.3 — Auditoria Tipográfica e ABNT sob Demanda na Fase 3

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Integrar a revisão final de estilo, coesão e densidade antes da exportação.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 3.4 — Exportação Real em PDF e DOCX — ABNT NBR 14724

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Substituir a impressão simples do navegador (window.print()) por gerador real de .docx e .pdf respeitando margens, paginação, recuos e cabeçalhos ABNT.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 3.5 — Robustez do Acervo RAG e Busca Real

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Ampliar fontes e cobertura de bases abertas para todas as áreas de conhecimento, garantindo zero dependência de respostas de contingência no uso em produção.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

## Prioridade 4 — Integração Incremental das Ferramentas Separadas — Hub Interno

### 4.1 — Site Letra Alfa — Portal Institucional

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Conectar o card do painel/hub à URL ou micro-app oficial com navegação bidirecional para o Editor.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 4.2 — Verificador de Plágio Integrado

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Desenvolver como serviço separado e plugar no Hub + botão de verificação dentro do Editor Alfa para analisar os capítulos já escritos.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 4.3 — Gerador de Slides para Defesa

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Desenvolver separado recebendo o sumário e os textos do Editor Alfa via JSON para montar os slides da banca.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 4.4 — Revisão Avançada & Formatador ABNT Completo

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Módulo dedicado a correção gramatical, estilo acadêmico e checagem final de normas para trabalhos importados ou escritos no editor.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 4.5 — Pesquisa & Referências — Zotero / Mendeley / Web Clipper

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Importação externa de bibliotecas bibliográficas para dentro da Gaveta do projeto.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 4.6 — Modo Foco, Histórico de Versões e Revisão Colaborativa — Orientador

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Versionamento na nuvem com comparação de alterações e links de leitura/comentário para orientadores.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 4.7 — Criador de Pôster Científico e Roteiro para Defesa Oral

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Ferramentas complementares de pós-texto usando o resumo e os resultados do trabalho.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

## Prioridade 5 — Operação, Afiliados, Serviços Humanos e Qualidade

### 5.1 — Painel do Afiliado e Gestão de Comissões

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Links rastreáveis de indicação, contagem de conversões e repasse conforme prometido na aba Parcerias.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 5.2 — Painel Administrativo / Backoffice Unificado

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Tela privada para gerenciar assinantes, vagas de candidatos, leads VIP, custos de API e fila de moderação.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 5.3 — Módulo de Serviços com Assistência Humana

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Fluxo de agendamento/orçamento para Consultoria Acadêmica, Análise Estatística e Tradução Profissional.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

### 5.4 — Telemetria, LGPD e Testes E2E em Navegador Real

- [ ] Implementação concluída
- [ ] Testes concluídos com evidências
- [ ] Validação de Antonio registrada

Logs de erro centralizados no servidor, termos de uso / política de privacidade (LGPD) e testes automatizados cobrindo pagamento, login e cada nova ferramenta integrada.

| Acompanhamento | Registro |
|---|---|
| Estado | Planejado |
| Evidências, arquivos e commit | A registrar |
| Testes e resultados | A registrar |
| Pendências e decisões | A registrar |
| Última atualização | 18/11/2026 — cadastro inicial |

## Sugestão recebida para a próxima decisão

Definir o contrato padrão entre módulos, incluindo como o sistema principal abre cada ferramenta externa e troca dados com ela. A sugestão acompanha o material fornecido. A escolha de iniciar esse trabalho ainda será deliberada por Antonio.

## Histórico de atualização

| Data | Alteração | Evidência |
|---|---|---|
| 18/11/2026 | Cadastro dos 23 itens fornecidos, em cinco prioridades, com campos de implementação, testes e validação | Solicitação de Antonio neste chat |
