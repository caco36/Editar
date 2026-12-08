# ESPECIFICAÇÃO TÉCNICA E FUNCIONAL: CENTRAL DE BACKUP (WORKFILES)
**Versão:** 1.0  
**Subsistema:** Genesis Pro / Editor Alfa (MPL Engine v1.2)  
**Arquivo de Referência no Frontend:** `index.html` (linhas 505-517) e `src/services/StorageService.ts`  
**Finalidade:** Especificação da persistência local de múltiplos projetos, restauração de estados de trabalho e isolamento de dados.

---

## 1. VISÃO GERAL DO MÓDULO

A **Central de Backup (Workfiles)** é o módulo localizado na base da barra lateral esquerda da tela inicial. Sua finalidade é permitir que o aluno salve múltiplas versões do seu trabalho ou gerencie diferentes TCCs simultaneamente sem risco de perda de dados acidental.

O card é composto por:
1. **Campo de Nome do Backup (`#lib-project-name`):** Onde o usuário digita um identificador amigável (ex.: *"TCC Direito Penal - Versão Final"*).
2. **Botão Salvar Backup (`#btn-lib-save`):** Botão verde com ícone de disquete que realiza o snapshot completo do estado do aplicativo.
3. **Lista de Projetos Salvos (`#lib-projects-list`):** Contêiner com rolagem automática onde cada projeto salvo aparece como um item interativo contendo nome, data/hora, botão de restauração e botão de exclusão.

```
┌────────────────────────────────────────────────────────┐
│            CENTRAL DE BACKUP (WORKFILES)               │
├────────────────────────────────────────────────────────┤
│ [ Nome do Backup                     ] [ 💾 SALVAR ]   │
├────────────────────────────────────────────────────────┤
│ [Lista de Backups Salvos]                              │
│ 📁 TCC Enfermagem - V1 (22/10 14:30)    [Carregar] [🗑] │
│ 📁 TCC Pedagogia - V2 (23/10 09:15)     [Carregar] [🗑] │
└────────────────────────────────────────────────────────┘
```

---

## 2. A ESTRUTURA DO SNAPSHOT DE ESTADO

Ao acionar a função de salvar, o sistema captura a totalidade do estado da aplicação (`this.state`), encapsulando-o no seguinte esquema:

```typescript
interface WorkfileProject {
    id: number;              // Timestamp de criação (Date.now())
    name: string;            // Nome atribuído pelo usuário ou fallback com tema/curso
    timestamp: string;       // Data e hora legíveis (ex: "23/10/2026, 09:15")
    data: {
        course: string;
        theme: string;
        pages: number;
        docFont: string;
        sumario: string;
        sumarioReady: boolean;
        structureValidated: boolean;
        auditResult: any;
        editorContent: Record<string, string>;
        activeStructure: string[];
    };
}
```

---

## 3. O FLUXO DE RESTAURAÇÃO (MÉTODO `loadFromLibrary`)

Quando o aluno clica em um projeto salvo na lista:
1. O sistema lê o payload do snapshot selecionado;
2. Substitui atomicamente o objeto `this.state` do aplicativo;
3. Atualiza os campos de formulário da tela inicial (`#course-field`, `#theme-field`, `#page-slider`);
4. Executa `this.update()`, restabelecendo o semáforo de validação e o status do botão executor;
5. Executa `this.render()`, recriando o sumário formatado no painel central;
6. Grava o novo estado restaurado no `localStorage` sob a chave ativa `genesis_state`.

---

## 4. DIRETRIZES DE BACKEND / BANCO DE DADOS

Ao migrar a Central de Backup para uma arquitetura em nuvem (ex.: Firestore / Cloud SQL):
* A tabela/coleção `workfiles` deve indexar por `user_id`, `created_at` e `updated_at`.
* O payload de `editorContent` deve ser armazenado em formato JSON para suportar versionamento de parágrafos.
* Deve ser prevista uma política de retenção gratuita por 90 dias, com arquivamento automático após esse período.

---
**Fim do Documento.**
