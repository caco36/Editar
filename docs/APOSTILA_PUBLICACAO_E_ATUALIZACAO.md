# APOSTILA PRÁTICA — PUBLICAÇÃO, ATUALIZAÇÃO E LINK PÚBLICO DO EDITOR ALFA

> **Objetivo deste manual:** servir como guia definitivo passo a passo (pronto para imprimir) para colocar novas versões no ar em minutos, sem pagar taxas extras e sem perder tempo com configurações repetidas.

---

## 1. DADOS OFICIAIS DO SEU PROJETO (GUARDE ESTA FOLHA)

* **Nome do projeto no AI Studio:** `TESTE EDITHE - TABERNACULO IV - 041226`
* **Conta do GitHub:** `caco36`
* **Repositório Oficial no GitHub (Privado):** `https://github.com/caco36/Editar`
* **Branch oficial:** `main`
* **Link Público Ativo (Render Gratuito — pronto para enviar sem login):**
  `https://editar-t2dk.onrender.com`
* **Subdomínio Oficial Definitivo (Hostinger):**
  `https://editor.letralfa.com.br`

### Regras de ouro sobre os links do AI Studio
1. **NUNCA envie o link que começa com `ais-dev-`** — ele é privado da sua área de edição.
2. **NÃO precisa pagar os R$ 60,00 do botão *Publish* no AI Studio** — aquele botão tenta cobrar pré-pagamento do Google Cloud Run; usando o repositório `caco36/Editar` no Render gratuito você publica a custo zero.
3. **NUNCA crie outro repositório para este projeto** — o vínculo com `caco36/Editar` já foi feito uma única vez; daqui para frente tudo vai para dentro dele.

---

## 2. ROTINA DE ATUALIZAÇÃO (COMO SUBIR MUDANÇAS EM 2 MINUTOS)

Sempre que fizermos melhorias ou correções no aplicativo aqui no AI Studio, você **não precisa refazer nenhuma configuração no Render**. Faça apenas isto:

1. **Aqui no Google AI Studio:**
   * Clique na aba **GitHub** (na barra superior).
   * Confira se aparece `Repository: caco36/Editar · main`.
   * Clique para sincronizar/enviar (**Sync / Check sync status** ou **Push**) até aparecer a caixa verde confirmando que está sincronizado (`GitHub & Google AI Studio are currently in sync`).
2. **No Render (`dashboard.render.com`):**
   * Você não precisa fazer nada: o Render detecta o novo commit no GitHub automaticamente, refaz o build sozinho e atualiza `https://editar-t2dk.onrender.com` em cerca de 1 a 2 minutos.
   * Todas as suas variáveis de ambiente e configurações continuam salvas intactas.

---

## 3. COMO O RENDER ESTÁ CONFIGURADO (CASO PRECISE RECRIAR UM DIA)

Se algum dia você quiser subir em outra conta ou recriar o serviço do zero no `render.com` (plano gratuito, sem cartão):

1. Entre em **render.com** usando a conta do GitHub (`caco36`).
2. Clique em **`+ New`** (canto superior direito) → **Web Service**.
3. Escolha o repositório **`caco36/Editar`**.
4. Preencha exatamente estes campos:
   * **Language / Runtime:** `Node`
   * **Branch:** `main`
   * **Root Directory:** *(deixar vazio)*
   * **Build Command:** `npm install && npm run build`
   * **Start Command:** `npm start`
   * **Instance Type:** `Free ($0 / month)`
5. Em **Environment Variables**, cadastre:
   * `NODE_ENV` = `production`
   * `NODE_VERSION` = `22` *(obrigatório usar Node 22+ para o servidor iniciar)*
6. Clique em **Deploy web service**.

---

## 4. COMPORTAMENTO DO LINK GRATUITO DO RENDER

* **Visitantes sem login (0 tokens gastos):** qualquer pessoa que abrir `https://editar-t2dk.onrender.com` cai direto no painel inicial e pode clicar em **"Explorar TCC Exemplo (0 API)"** para visualizar, editar e exportar PDF/DOCX sem criar conta e sem gastar sua API.
* **Pausa automática (hibernação):** no plano gratuito do Render, se o site ficar **15 minutos sem nenhum acesso**, o servidor entra em repouso. O primeiro acesso depois da pausa demora cerca de **30 a 50 segundos** para acordar; depois funciona rápido normalmente.
* **Armazenamento no plano gratuito:** no plano Free do Render, arquivos gravados localmente no servidor (como cadastros em arquivo JSON) são apagados quando o servidor reinicia.
  * **Para testes e demonstrações:** funciona perfeitamente sem banco externo.
  * **Quando liberar para alunos reais pagando:** é obrigatório ligar um banco externo (MySQL) nas variáveis de ambiente — ou usar sua hospedagem definitiva.

---

## 5. SOBRE A HOSTINGER (`editor.letralfa.com.br`) — POR QUE TRAVOU E COMO USAR DEPOIS

* **Motivo do bloqueio visto no painel:** ao entrar pela barra roxa *"Acesso de administrador / conta que você está gerenciando"* (`gabriel039g14@gmail.com`), a Hostinger bloqueia o botão *"Vamos conectar o provedor do Git?"* e não deixa vincular o GitHub nem criar novos apps Node.js.
* **Como atualizar o subdomínio definitivo quando tiver o login da conta titular:**
  1. Entrar na Hostinger com o **e-mail e senha da conta titular** (sair do acesso gerenciado).
  2. Abrir o aplicativo **`editor.letralfa.com.br`** já existente → conectar ao repositório **`caco36/Editar`** (branch `main`).
  3. Conferir a versão do **Node.js (22 ou 24)**, Build `npm run build`, Start `npm start` e variável `NODE_ENV=production`.
  4. Clicar em **Reimplantar / Redeploy**.
  5. Conferir **Logs de execução** se aparecer erro 503.

---

## 6. CHECKLIST FINAL ANTES DE ABRIR PARA ALUNOS PAGANTES (PRODUÇÃO REAL)

Quando for virar a chave para vender oficialmente (seja no Render pago/com MySQL ou na Hostinger titular), preencha estas variáveis privadas no painel da hospedagem (**nunca coloque senhas ou chaves no código nem no GitHub**):

- [ ] `NODE_ENV` = `production`
- [ ] `NODE_VERSION` = `22` (ou Node 22/24 selecionado no painel)
- [ ] `GEMINI_API_KEY` = *(sua chave oficial da API do Gemini)*
- [ ] `APP_URL` = *(URL oficial sem barra no final, ex.: `https://editor.letralfa.com.br`)*
- [ ] `ADMIN_EMAIL` = `hazimuthe@gmail.com`
- [ ] `ADMIN_BOOTSTRAP_PASSCODE` = *(sua senha inicial de ativação do Admin)*
- [ ] Conexão com banco **MySQL** persistente:
  - `DB_DRIVER` = `mysql`
  - `MYSQL_HOST`, `MYSQL_PORT` (`3306`), `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`
- [ ] **Teste real obrigatório após publicar:** gerar 1 trabalho completo pago do início ao fim usando a chave real (Edithe → Sumário → Geração Autônoma na Fase 3 → Salvamento Final → Exportar PDF e DOCX).
- [ ] **Conferência comercial:** validar os valores dos combos e o link de pagamento externo (Mercado Pago / Asaas) ou atendimento PIX via WhatsApp nas Configurações de Administrador.
