# ÍNDICE GERAL DE ESPECIFICAÇÕES TÉCNICAS E ARQUITETURA
**Sistema:** Genesis Pro / Editor Alfa (MPL Engine v1.2)  
**Ambiente:** Google AI Studio Build  
**Data de Consolidação:** Outubro de 2026

---

## 📚 ESPECIFICAÇÕES DOS MÓDULOS (DOCUMENTAÇÃO CANÔNICA)

Esta pasta reúne a radiografia técnica e funcional de todos os módulos que compõem o sistema, servindo de base arquitetural para a implementação do backend, orquestração dos agentes e motores de geração acadêmica.

| Documento | Módulo Correspondente | Descrição Sintética |
| :--- | :--- | :--- |
| [`MODULO_DE_IDENTIDADE.md`](./MODULO_DE_IDENTIDADE.md) | **Módulo de Identidade** | Curso/Graduação (Semente primitiva), Fonte ABNT (Arial vs Times) e Bifurcação de Temas Pareto 80/20 (10 Temas Rápidos vs Análise Profunda). |
| [`MODULO_DELIMITACAO_TEMA.md`](./MODULO_DELIMITACAO_TEMA.md) | **Delimitação de Tema** | Regra dos 34 a 84 caracteres, Regra do Pivot (`:`), prevenção do colapso da Capa ABNT e os 4 estados do Semáforo reativo. |
| [`MODULO_CONFIGURACAO_VOLUME.md`](./MODULO_CONFIGURACAO_VOLUME.md) | **Configuração de Volume** | Motor matemático $P = I + D + C$, proporções de Introdução (8,5%), Conclusão (7%), fatiamento TSAC e algoritmo Anti-Gêmeos determinístico. |
| [`MODULO_MOTOR_EXECUTOR_E_AUDITORIA.md`](./MODULO_MOTOR_EXECUTOR_E_AUDITORIA.md) | **Motor Executor e Auditoria** | Máquina de estados do botão principal, pipeline de 7 passos dos agentes (`Search`, `Genesis`, `Fiscal`, `AcademicEngine`, `Orchestrator`) e travas GIC-010. |
| [`MODULO_CENTRAL_BACKUP.md`](./MODULO_CENTRAL_BACKUP.md) | **Central de Backup (Workfiles)** | Snapshots completos de estado da aplicação, restauração atômica, LocalStorage e modelagem para banco de dados. |
| [`MODULO_PREVIEW_SUMARIO_ABNT.md`](./MODULO_PREVIEW_SUMARIO_ABNT.md) | **Viewport do Sumário (ABNT)** | Folha virtual A4, hierarquia tipográfica Fiocruz (Níveis 1 a 5) e o algoritmo de CSS Grid indestrutível com máscara de auto-correção. |
| [`MODULO_FASES_1_E_2_INTEGRADAS_RAG_BUSCA_ESCORE.md`](./MODULO_FASES_1_E_2_INTEGRADAS_RAG_BUSCA_ESCORE.md) | **Fases 1 e 2 Integradas (RAG + Busca + Escore)** | Busca única pelo Tema-E, Checklist Tolerância Zero (`1 falso em N = descarte total`), vigência legal comparativa, Escore 0–100 (11 opções) e RAG escalável de 3+ gavetas no servidor. |

---

## 📂 TOMO DEFINITIVO (MEMÓRIA HISTÓRICA DO PROJETO)
Para consultar a documentação histórica em formato HTML interativo, acesse os arquivos na pasta [`docs/tomo_definitivo/`](./tomo_definitivo/):
* `00_sumario_mestre.html`
* `livro1_genese_sumario.html`
* `livro2_busca_citacoes.html`
* `livro3_redacao_texto.html`
* `livro4_edicao_manual.html`
