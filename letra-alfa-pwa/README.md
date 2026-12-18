# LETRA ALFA PWA — validação isolada
Versão instalável, publicada separadamente do Editor Alfa em produção. Reutiliza a estrutura pedagógica e as regras de domínio da integração anterior. IndexedDB transacional local, sem autenticação institucional ou sincronização. Não inserir dados reais de alunos. O service worker armazena somente o shell estático. Build executa verificações de sintaxe e regras de domínio e gera ícones PNG. Os 17 módulos completos e a integração institucional continuam pendentes.

## Revisão 2
LA-11 acompanhamento local com seleção de matrículas vigentes e revisões; LA-12 devolutivas locais com origem P/M, classificação coletiva e exceções; LA-14 relatório de frequência filtrado, CSV e impressão. Classificações são decisões provisórias, não certificadas Betha. Nenhuma publicação externa, autenticação ou sincronização habilitada. Atualização do shell offline versionada, sem apagar IndexedDB. Testes de domínio executados durante o build.

## Revisão 3
LA-13 ciclo de atividade local com destinatários explícitos, leitura independente, entrega, devolução, reenvio, conclusão e retirada com preservação. PC-05 ensaio de bloqueio e reabertura: confere frequência pelas aulas cadastradas, notas, aprovação e revisões; não substitui calendário ou fórmula homologada, nem controle de acesso. Exportação JSON integral, sem restauração automática. Novos testes de domínio executados no build. Não inserir dados reais. Nenhuma comunicação externa ou sincronização institucional.

## Revisão 4
Demonstração automática, isolada no IndexedDB (demo-v4), com data de referência 15/06/2026. Base 2 escolas, 3 turmas, 32 alunos fictícios, horários, frequência, planos em vários estados, conteúdos, instrumentos, notas, observações, devolutivas e atividades. Espaço local antigo preservado na chave local. Reset somente da demonstração. Chamada por botões P/F/J/A/D/? e contadores instantâneos; notas em lote com prévia e validação atômica. Confirmação de descarte de alterações não salvas. Não usar dados reais.

## Revisão 5
HTML autocontido, sem dependência de MIME de módulos na inicialização; fallback de demonstração temporária se IndexedDB estiver bloqueado, explicitamente sinalizado. Verificações de interface em Chromium no build, além dos testes de domínio. Nenhum dado anterior apagado. O modo temporário não persiste ao fechar.

## Revisão 6
Central de ajuda contextual, FAQ pesquisável, 16 guias e conjuntos de slides, glossário, capturas reais geradas no Chromium e três vídeos legendados de capturas sequenciais. Documentação diferencia a operação LETRA ALFA das divergências Betha; sem homologação de equivalência. Mídia gerada no build e textos incorporados ao HTML. Vídeos não são gravações ao vivo. Base fictícia preservada.

## Revisão 7 — Reconciliação funcional parcial
Fontes: https://educacao.ajuda.betha.cloud/professores/Ajuda/Registrando/ e https://educacao.ajuda.betha.cloud/professores/Ajuda/Planejando/. Frequência híbrida: configuração local de turma e grupos, sigla remota, seleção coletiva de grupos presenciais, filtro, prévia acumulada recalculada antes de salvar. Planejamento: início/fim no mesmo período (restrição própria conservadora), pesquisa e filtro, cópia para turma da mesma escola em rascunho. A base nova exemplifica turma híbrida em Escola Caminhos. Base existente preservada; para habilitar híbrido, configure turma ou restaure exemplos se desejar (apaga somente demo). Não há certificação de equivalência; motivos e permissões, integração, planejamento coletivo e CHA estruturados continuam pendentes.

## Revisão 8 — Planejamento coletivo
Referência direta: https://educacao.ajuda.betha.cloud/professores/Ajuda/Planejando/ (passos Turmas, Componentes, Detalhamento e configuração de etapas). Registro único com classIds, contextos por turma, CHA de catálogo local filtrado por componente, aulas sugeridas sem criar horários, seleção e revisão; política local por escola com snapshot e validação. Planos antigos lidos sem migração destrutiva. Cópia não transfere vínculos antigos. Decisões próprias: mesma escola, intervalo em período único e uma turma/componente por contexto; não representa autorização institucional nem equivalência total. Anexos binários, múltiplos componentes por turma, campos personalizados arbitrários, rascunho automático e linha do tempo ainda pendentes.