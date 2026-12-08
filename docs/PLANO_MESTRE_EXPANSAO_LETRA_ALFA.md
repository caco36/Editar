# PLANO MESTRE DE EXPANSÃO — ECOSSISTEMA LETRA ALFA / SILA

> **Documento complementar da planilha `docs/PLANILHA_MESTRE_EXPANSAO_LETRA_ALFA.xlsx`.**
> Consolidado estratégico cobrindo a evolução do **MVP atual (V1 TCC)** até a cobertura completa da jornada educacional (**Educação Infantil/Prezinho, Fundamental I e II, Ensino Médio/ENEM, Técnico, Superior, Pós-Graduação e Portal de Controle para Pais, Professores e Escolas**).

---

## 1. RESPOSTA ESTRATÉGICA: SEPARAR APPS OU ATUALIZAR TUDO JUNTO?

### Arquitetura Híbrida Recomendada (Núcleo Único + Vitrines Separadas)
* **O erro mais caro seria misturar tudo na mesma tela inicial:** um universitário desesperado para entregar o TCC dentro da ABNT não quer ver "livro de colorir" na tela inicial, e uma mãe buscando atividades para criança de 4 anos foge de termos como "NBR 14724" ou "Matriz TSAC".
* **A solução ideal para escalar sem refazer trabalho:**
  1. **Camada Compartilhada (Cérebro SILA único):** um mesmo servidor/banco MySQL para **Cadastro/Login único**, **Assinaturas/Vouchers/Pagamentos**, **Controle de Cotas de IA**, **Motor de PDF/DOCX** e **Painel Administrativo único**.
  2. **Vitrines/Subdomínios Separados por Público:**
     * `editor.letralfa.com.br` → **V1 / V1.5 (Superior & Pós ABNT/APA)** *(já pronto)*
     * `medio.letralfa.com.br` → **V2 (Ensino Médio, Técnico & Redação ENEM)**
     * `escolar.letralfa.com.br` → **V3 (Ensino Fundamental / Ginásio 1º ao 9º ano)**
     * `kids.letralfa.com.br` → **V4 (Pré-escola / Prezinho & Livros de Colorir)**
     * `escola.letralfa.com.br` → **V5 (Portal SILA de Controle para Pais, Professores e Escolas)**

---

## 2. MAPA DAS 6 VERSÕES EVOLUTIVAS

| Versão | Produto | Público Final | Quem Paga | Modelo Comercial | Destaque Principal |
|---|---|---|---|---|---|
| **V1 (Pronta)** | Editor Alfa · TCC | Graduação | Aluno | Avulso (R$ 79–120) + Ferramentas (R$ 9,99/mês) | ABNT completa + Edithe + PDF/DOCX sincronizados |
| **V1.5** | Editor Alfa · Pós & Artigos | Pós, Mestrado, Doutorado | Pesquisador | Avulso (R$ 59–297) ou Mensal (R$ 39,90) | Dissertação, Tese, Artigos, normas APA 7ª e Vancouver |
| **V2** | Alfa Médio & ENEM | 1º ao 3º Ano e Técnico | Pais / Aluno | Mensal (R$ 19,90) ou Anual (R$ 149) | Redação ENEM 5 competências, seminários, estágio técnico |
| **V3** | Alfa Fundamental (Ginásio) | 1º ao 9º Ano (6–14 anos) | Pais / Escola | Plano Família (R$ 24,90/mês) | Modo Tutor Socrático (ensina sem dar cola), BNCC, feiras |
| **V4** | Alfa Kids · Prezinho & Colorir | Crianças 2–5 anos | Pais / Professoras / Creches | Kits R$ 14,90–24,90 ou Clube R$ 29,90/mês | **Livros de colorir A4**, pontilhado, alfabetização, cartazes |
| **V5** | SILA Pais, Professores & Escolas | Escolas e Famílias | Direção / Pais | B2B R$ 99/turma ou R$ 490–1.490/mês | Turmas, tarefas, correção em lote, controle parental LGPD |

---

## 3. O SEGREDO DA MARGEM DE LUCRO (CUSTO DE IA POR PRODUTO)

1. **Texto Acadêmico e Escolar (`gemini-3-flash-preview`):**
   * Um TCC inteiro gasta em média **R$ 0,15 a R$ 0,50** de API — vendido a **R$ 79–120**, entrega margem bruta superior a **98%**.
2. **Livros de Colorir e Ilustrações Infantis (Atenção Crítica!):**
   * Geração de imagens custa muito mais que texto (cerca de **R$ 0,15 a R$ 0,25 por imagem**). Gerar 20 desenhos inéditos do zero para cada usuário custaria **R$ 3,00 a R$ 5,00 por livro**.
   * **Estratégia "Acervo Compartilhado 0-Token":** toda ilustração gerada em traço preto e branco (*line-art*) é catalogada no banco por tema/faixa etária. Quando outro pai ou professora pede *"Livro de Colorir Dinossauros"*, o sistema monta o PDF A4 com páginas do acervo (**R$ 0,00 de IA**) e só usa IA na hora para personalizar capa com o nome da criança ou páginas exclusivas!
3. **Motor PDF/DOCX e Correção de Regras:**
   * 100% determinístico no código (`jsPDF` / `docx` / validadores BNCC & ABNT) → **custo R$ 0,00 de API**.

---

## 4. GOVERNANÇA, ÉTICA E CONFORMIDADE LEGAL (PAIS, PROFESSORES E ESCOLAS)

* **Anti-Cola no Fundamental e Médio (O que convence pais e escolas a pagar):** em vez de só entregar um trabalho pronto para o aluno copiar, a IA atua no **Modo Estudo Guiado** — explica o conceito, gera perguntas norteadoras, corrige rascunhos escritos pelo estudante e mostra para o pai/professor o histórico do que foi editado vs. sugerido.
* **LGPD & Proteção de Menores (Art. 14 da LGPD):** para estudantes menores de 18 anos (V2, V3 e V4), o cadastro e o consentimento precisam estar vinculados ao **responsável legal (pai/mãe)** ou à **escola contratante**, com coleta mínima de dados e zero exposição pública de perfis infantis.

---

## 5. ORDEM DE EXECUÇÃO RECOMENDADA (SEM ATROPELAR ETAPAS)

1. **Hoje (V1):** Conectar MySQL + `GEMINI_API_KEY` + link Asaas/Mercado Pago na hospedagem definitiva e fazer as **primeiras 10 a 30 vendas reais de TCC**.
2. **Logo em seguida:** Automatizar confirmação de pagamento por *webhook* (Asaas/Mercado Pago) quando o volume manual no WhatsApp começar a tomar tempo.
3. **Expansão 1 (Menor esforço de código — V1.5 & V2):** Adicionar perfis de Pós-Graduação/Artigos e o produto **Ensino Médio / Redação ENEM** reutilizando a base de texto já testada.
4. **Expansão 2 (Maior potencial viral — V4 Kits Infantis/Colorir):** Montar um acervo inicial de 50 a 100 desenhos em cache e lançar pacotes de entrada baratos (R$ 19,90) para professoras de educação infantil e mães, convertendo para o Clube Mensal (R$ 29,90/mês).
5. **Expansão 3 (Escala B2B — V3 & V5 Escolas):** Fechar 1 escola parceira piloto gratuita por 30 dias para validar o Painel de Professores e Pais antes de vender licenças anuais para escolas.
