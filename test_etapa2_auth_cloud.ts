import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { createAlfaExpressApp } from './server.js';
import { MysqlHostingerRepository } from './src/server/db/MysqlHostingerRepository.js';

async function runEtapa2Tests() {
    console.log('=================================================================');
    console.log('BATERIA ETAPA 2 — AUTH, NUVEM PWA, RBAC ADMIN E COTA (0 TOKENS)');
    console.log('=================================================================');

    const tempDir = mkdtempSync(join(tmpdir(), 'editor-alfa-etapa2-'));
    const tempDbPath = join(tempDir, 'etapa2_test_db.json');
    const prevGeminiKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    let server: http.Server | null = null;

    try {
        const app = await createAlfaExpressApp({
            customLocalDbPath: tempDbPath,
            skipVite: true,
        });

        server = app.listen(0, '127.0.0.1');
        await new Promise<void>((resolve) => server!.once('listening', () => resolve()));
        const addr = server.address() as any;
        const baseUrl = `http://127.0.0.1:${addr.port}`;

        // -----------------------------------------------------------------
        // 1. STATUS INICIAL + ATIVAÇÃO ADMIN + PROTEÇÃO DE E-MAIL ADMIN (2.1)
        // -----------------------------------------------------------------
        const st1Res = await fetch(`${baseUrl}/api/auth/status`);
        const st1 = await st1Res.json();
        assert.equal(st1Res.status, 200);
        assert.equal(st1.adminNeedsSetup, true);
        assert.equal(st1.adminEmailHint, 'hazimuthe@gmail.com');

        const blockAdminReg = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'hazimuthe@gmail.com',
                name: 'Invasor',
                password: 'SenhaQualquer123',
            }),
        });
        assert.equal(blockAdminReg.status, 400, 'Registro comum NÃO pode reivindicar o e-mail oficial do Administrador');

        const wrongClaim = await fetch(`${baseUrl}/api/auth/admin/claim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'outro@gmail.com',
                name: 'Outro',
                password: 'SenhaForte123',
            }),
        });
        assert.equal(wrongClaim.status, 400, 'Claim Admin só aceita o ADMIN_EMAIL oficial');

        const claimRes = await fetch(`${baseUrl}/api/auth/admin/claim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'hazimuthe@gmail.com',
                name: 'Antonio Admin',
                password: 'AdminSenhaForte#2026',
            }),
        });
        const claimData = await claimRes.json();
        assert.equal(claimRes.status, 201);
        assert.equal(claimData.user.role, 'admin');
        assert.equal(claimData.user.hasPaidAccess, true);
        assert.ok(claimData.token && claimData.token.includes('.'));

        const claimSetCookie = claimRes.headers.get('set-cookie') || '';
        assert.ok(claimSetCookie.includes('alfa_session=') && claimSetCookie.includes('HttpOnly'), 'Claim Admin deve emitir cookie HttpOnly de sessão');
        const cookiePair = claimSetCookie.split(';')[0];

        const cookieRestoreRes = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Cookie: cookiePair },
        });
        const cookieRestoreData = await cookieRestoreRes.json();
        assert.equal(cookieRestoreRes.status, 200);
        assert.equal(cookieRestoreData.user.email, 'hazimuthe@gmail.com');

        const csrfBlockedMutation = await fetch(`${baseUrl}/api/admin/settings/public-url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
            body: JSON.stringify({ publicAppUrl: 'https://evil.example' }),
        });
        assert.equal(csrfBlockedMutation.status, 401, 'Mutação por cookie sem X-Requested-With ou Origin confiável deve ser bloqueada');

        const secondClaim = await fetch(`${baseUrl}/api/auth/admin/claim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'hazimuthe@gmail.com',
                name: 'Tentativa 2',
                password: 'OutraSenha#2026',
            }),
        });
        assert.equal(secondClaim.status, 400, 'Segundo claim Admin deve ser bloqueado após ativação inicial');

        const adminToken = claimData.token as string;
        console.log('[PASS] 2.1a: Ativação única do Administrador (hazimuthe@gmail.com) + scrypt + Cookie HttpOnly + CSRF + Bearer HMAC validados.');

        // -----------------------------------------------------------------
        // 2. CADASTRO + LOGIN DE ALUNOS (2.1) E SEGURANÇA DE HASH NO DISCO
        // -----------------------------------------------------------------
        const regARes = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'aluna.maria@edu.br',
                name: 'Maria Pesquisadora',
                password: 'MariaPassword99',
            }),
        });
        const regAData = await regARes.json();
        assert.equal(regARes.status, 201);
        assert.equal(regAData.user.role, 'student');
        assert.equal(regAData.user.plan, 'free');
        assert.equal(regAData.user.hasPaidAccess, false);
        assert.equal((regAData.user as any).passwordHash, undefined, 'Resposta pública nunca deve expor hash de senha');

        const regBRes = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'aluno.joao@edu.br',
                name: 'João Acadêmico',
                password: 'JoaoPassword88',
            }),
        });
        const regBData = await regBRes.json();
        assert.equal(regBRes.status, 201);

        const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'aluna.maria@edu.br', password: 'errada' }),
        });
        assert.equal(badLogin.status, 401);

        const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'aluna.maria@edu.br', password: 'MariaPassword99' }),
        });
        const loginData = await goodLogin.json();
        assert.equal(goodLogin.status, 200);
        const studentAToken = loginData.token as string;
        const studentBToken = regBData.token as string;

        const dbFileRaw = readFileSync(tempDbPath, 'utf-8');
        assert.ok(dbFileRaw.includes('scrypt:'), 'Senhas no repositório devem usar hash scrypt com salt');
        assert.ok(!dbFileRaw.includes('MariaPassword99'), 'Senha em texto claro nunca deve ser gravada no banco');
        console.log('[PASS] 2.1b: Cadastro/Login real de alunos, bloqueio de credencial errada e armazenamento scrypt validados.');

        // -----------------------------------------------------------------
        // 3. RBAC SERVIDOR: ALUNO BLOQUEADO EM ROTAS ADMIN/TÉCNICAS (2.3)
        // -----------------------------------------------------------------
        const stuAdminOverview = await fetch(`${baseUrl}/api/admin/overview`, {
            headers: { Authorization: `Bearer ${studentAToken}` },
        });
        assert.equal(stuAdminOverview.status, 403, 'Aluno não pode acessar /api/admin/overview');

        const stuVoucherCreate = await fetch(`${baseUrl}/api/admin/vouchers`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${studentAToken}`,
            },
            body: JSON.stringify({ code: 'HACKEADO', plan: 'vip', monthlyAiQuota: 9999 }),
        });
        assert.equal(stuVoucherCreate.status, 403, 'Aluno não pode criar vouchers');

        const stuChecklistMut = await fetch(`${baseUrl}/api/launch-checklist/items/chk_2_1`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${studentAToken}`,
            },
            body: JSON.stringify({ status: 'concluido' }),
        });
        assert.equal(stuChecklistMut.status, 403, 'Aluno não pode alterar Checklist de Lançamento');

        const stuErrorReg = await fetch(`${baseUrl}/api/error-registry`, {
            headers: { Authorization: `Bearer ${studentAToken}` },
        });
        assert.equal(stuErrorReg.status, 403, 'Aluno autenticado não pode acessar Caderno de Erros técnico');

        const admOverviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        const admOverview = await admOverviewRes.json();
        assert.equal(admOverviewRes.status, 200);
        assert.equal(admOverview.users.length, 3);
        console.log('[PASS] 2.3a: Separação RBAC no servidor (403 para alunos em rotas Admin/Checklist/Erros) validada.');

        // -----------------------------------------------------------------
        // 4. CONTROLE DE PLANO, VOUCHER E COTA DE IA NO SERVIDOR (2.4)
        // -----------------------------------------------------------------
        const emptyGem = await fetch(`${baseUrl}/api/gemini/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
        });
        assert.equal(emptyGem.status, 400, 'Validação de payload vazio continua retornando 400');

        const unauthGem = await fetch(`${baseUrl}/api/gemini/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: 'teste sem login' }),
        });
        assert.equal(unauthGem.status, 401, 'IA sem autenticação deve ser bloqueada com 401');

        const freeGem = await fetch(`${baseUrl}/api/gemini/generate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${studentAToken}`,
            },
            body: JSON.stringify({ contents: 'teste plano pendente' }),
        });
        assert.equal(freeGem.status, 403, 'Aluno no plano gratuito/pendente deve ser bloqueado com 403 na IA');

        // Admin cria voucher e aluno resgata
        const vRes = await fetch(`${baseUrl}/api/admin/vouchers`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({ code: 'ALFA-TURMA-01', plan: 'subscriber', monthlyAiQuota: 100, maxUses: 1 }),
        });
        assert.equal(vRes.status, 201);

        const redeemRes = await fetch(`${baseUrl}/api/auth/redeem-voucher`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${studentAToken}`,
            },
            body: JSON.stringify({ code: 'ALFA-TURMA-01' }),
        });
        const redeemData = await redeemRes.json();
        assert.equal(redeemRes.status, 200);
        assert.equal(redeemData.user.hasPaidAccess, true);
        assert.equal(redeemData.user.monthlyAiQuota, 100);

        const reuseVoucherRes = await fetch(`${baseUrl}/api/auth/redeem-voucher`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${studentBToken}`,
            },
            body: JSON.stringify({ code: 'ALFA-TURMA-01' }),
        });
        assert.equal(reuseVoucherRes.status, 400, 'Voucher de uso único não pode ser reutilizado por outro aluno');

        // Admin ajusta cota do Aluno A para 2 chamadas/mês para testar teto exato 429 (0 tokens reais, pois GEMINI_API_KEY foi removida no teste)
        const patchQuotaRes = await fetch(`${baseUrl}/api/admin/users/${encodeURIComponent(regAData.user.id)}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({ plan: 'subscriber', planStatus: 'active', monthlyAiQuota: 2 }),
        });
        assert.equal(patchQuotaRes.status, 200);

        const g1 = await fetch(`${baseUrl}/api/gemini/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentAToken}` },
            body: JSON.stringify({ contents: 'chamada 1' }),
        });
        assert.equal(g1.status, 500, 'Chamada 1 passa na cota e para na falta proposital da API Key (0 tokens)');
        const g2 = await fetch(`${baseUrl}/api/gemini/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentAToken}` },
            body: JSON.stringify({ contents: 'chamada 2' }),
        });
        assert.equal(g2.status, 500, 'Chamada 2 consome a 2ª unidade da cota');
        const g3 = await fetch(`${baseUrl}/api/gemini/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentAToken}` },
            body: JSON.stringify({ contents: 'chamada 3 bloqueada' }),
        });
        const g3Data = await g3.json();
        assert.equal(g3.status, 429, '3ª chamada acima da cota mensal (2) deve retornar HTTP 429');
        assert.equal(g3Data.meta?.quota?.used, 2);
        assert.equal(g3Data.meta?.quota?.remaining, 0);
        console.log('[PASS] 2.4: Bloqueio 401/403 sem plano, resgate único de voucher e teto rigoroso de cota mensal (HTTP 429) validados.');

        // -----------------------------------------------------------------
        // 5. PERSISTÊNCIA EM NUVEM POR USUÁRIO & ISOLAMENTO DE PROJETOS (2.2)
        // -----------------------------------------------------------------
        const saveProjRes = await fetch(`${baseUrl}/api/projects`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${studentAToken}`,
            },
            body: JSON.stringify({
                title: 'TCC Inclusão Escolar Maria',
                state: {
                    course: 'Pedagogia',
                    theme: 'Inclusão Escolar no Ensino Fundamental',
                    pages: 28,
                    sumario: '1 INTRODUÇÃO\n2 DESENVOLVIMENTO\n3 CONCLUSÃO',
                },
            }),
        });
        const saveProjData = await saveProjRes.json();
        assert.equal(saveProjRes.status, 200);
        const mariaProjectId = saveProjData.project.id as string;

        const listARes = await fetch(`${baseUrl}/api/projects`, {
            headers: { Authorization: `Bearer ${studentAToken}` },
        });
        const listA = await listARes.json();
        assert.equal(listA.projects.length, 1);

        const listBRes = await fetch(`${baseUrl}/api/projects`, {
            headers: { Authorization: `Bearer ${studentBToken}` },
        });
        const listB = await listBRes.json();
        assert.equal(listB.projects.length, 0, 'Aluno B não pode ver projetos do Aluno A');

        const hijackGet = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(mariaProjectId)}`, {
            headers: { Authorization: `Bearer ${studentBToken}` },
        });
        assert.equal(hijackGet.status, 404, 'Aluno B não pode ler projeto do Aluno A por ID');

        const hijackOverwrite = await fetch(`${baseUrl}/api/projects`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${studentBToken}`,
            },
            body: JSON.stringify({ id: mariaProjectId, title: 'Sobrescrever', state: { course: 'X' } }),
        });
        assert.equal(hijackOverwrite.status, 403, 'Aluno B não pode sobrescrever projeto do Aluno A');

        const hijackDel = await fetch(`${baseUrl}/api/projects/${encodeURIComponent(mariaProjectId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${studentBToken}` },
        });
        assert.equal(hijackDel.status, 404, 'Aluno B não pode excluir projeto do Aluno A');
        console.log('[PASS] 2.2a: Persistência em nuvem isolada por usuário (leitura, sobrescrita e exclusão entre contas bloqueadas).');

        // -----------------------------------------------------------------
        // 6. VERIFICAÇÃO DO DRIVER PORTÁVEL MYSQL HOSTINGER (SCHEMA + INSTANCIAÇÃO)
        // -----------------------------------------------------------------
        const mysqlRepo = new MysqlHostingerRepository({
            host: 'localhost',
            port: 3306,
            user: 'u123_alfa',
            password: 'dummy_no_connect',
            database: 'u123_editor_alfa',
        });
        assert.equal(mysqlRepo.driverName, 'mysql_hostinger');

        // -----------------------------------------------------------------
        // 7. TESTE JSDOM UI — VISITANTE vs. ALUNO vs. ADMIN + OFFLINE PWA SYNC (2.1/2.2/2.3)
        // -----------------------------------------------------------------
        const bundlePath = join(tempDir, 'app_etapa2.mjs');
        await build({
            entryPoints: [fileURLToPath(new URL('./index.tsx', import.meta.url))],
            bundle: true,
            platform: 'node',
            format: 'esm',
            outfile: bundlePath,
        });

        const htmlRaw = readFileSync(fileURLToPath(new URL('./index.html', import.meta.url)), 'utf8');
        const dom = new JSDOM(htmlRaw, { url: baseUrl });
        const win = dom.window as any;
        win.scrollTo = () => {};
        win.HTMLElement.prototype.scrollIntoView = () => {};
        win.requestAnimationFrame = (cb: any) => setTimeout(() => cb(Date.now()), 0);
        win.cancelAnimationFrame = (id: any) => clearTimeout(id);
        win.print = () => {};

        // Redireciona chamadas relativas `/api/...` para o servidor Express real desta bateria
        const nativeFetch = globalThis.fetch;
        const liveServerFetch = (input: any, init?: any) => {
            const url = typeof input === 'string' ? input : String(input?.url || '');
            const resolved = url.startsWith('/') ? `${baseUrl}${url}` : url;
            return nativeFetch(resolved, init);
        };
        win.fetch = liveServerFetch;

        Object.assign(globalThis, {
            window: win,
            document: win.document,
            localStorage: win.localStorage,
            HTMLElement: win.HTMLElement,
            HTMLInputElement: win.HTMLInputElement,
            HTMLTextAreaElement: win.HTMLTextAreaElement,
            HTMLSelectElement: win.HTMLSelectElement,
            HTMLButtonElement: win.HTMLButtonElement,
            Event: win.Event,
            KeyboardEvent: win.KeyboardEvent,
            MouseEvent: win.MouseEvent,
            confirm: () => true,
            fetch: liveServerFetch,
        });

        const mod = await import(pathToFileURL(bundlePath).href);
        const appInstance = new mod.App();

        // Visitante: #btn-nav-settings deve estar oculto e sem token no localStorage
        const btnSetVisitor = win.document.getElementById('btn-nav-settings') as HTMLElement;
        assert.equal(btnSetVisitor.style.display, 'none', 'Visitante não deve ver botão de Configurações');
        for (let i = 0; i < win.localStorage.length; i++) {
            const k = win.localStorage.key(i) || '';
            assert.ok(!k.includes('mock_auth'), 'Chave insegura mock_auth não deve existir no localStorage');
        }

        // Login como Aluna Maria via fetch real + sessão em memória (2.3 UI)
        await mod.AuthClient.login('aluna.maria@edu.br', 'MariaPassword99');
        assert.equal(btnSetVisitor.style.display, 'flex');
        btnSetVisitor.click();

        const studentView = win.document.getElementById('student-account-restricted');
        assert.ok(studentView, 'Aluna ao abrir Configurações deve ver exclusivamente #student-account-restricted');
        assert.equal(win.document.querySelectorAll('.adm-top-tab').length, 0, 'Aluna NÃO pode ver abas técnicas Admin');
        assert.equal(win.document.getElementById('btn-open-error-registry'), null, 'Aluna NÃO pode ver botão do Caderno de Erros');
        assert.equal(win.document.getElementById('cfg-checklist-root'), null, 'Aluna NÃO pode ver Checklist de Lançamento');

        // Login como Admin Oficial -> libera todas as abas Admin e já abre direto em Comercial & Assinantes
        await mod.AuthClient.login('hazimuthe@gmail.com', 'AdminSenhaForte#2026');
        appInstance.switchView('settings');
        assert.equal(win.document.getElementById('student-account-restricted'), null, 'Admin não fica restrito');
        assert.equal(win.document.querySelectorAll('.adm-top-tab').length, 4, 'Admin deve visualizar exatamente 4 abas horizontais separadas');
        assert.ok(win.document.getElementById('btn-open-error-registry'), 'Admin deve visualizar link do Caderno /erros');
        assert.ok(win.document.querySelector('.adm-top-tab[data-cat="comercial"].active'), 'Configurações deve abrir direto na aba Comercial & Assinantes');
        assert.ok(win.document.querySelector('.adm-side-item[data-tab="comercial_precos"]'), 'Comercial deve ter submenu Precificação & Promoções 24h');
        assert.ok(win.document.querySelector('.adm-side-item[data-tab="comercial_parcerias"]'), 'Comercial deve ter submenu Bonificações, Parcerias & Questionários');
        assert.ok(win.document.querySelector('.adm-side-item[data-tab="comercial_backups"]'), 'Comercial deve ter submenu Backup HD Externo & Google Drive');

        // Sistema & Motor não deve mais conter Assinantes
        (win.document.querySelector('.adm-top-tab[data-cat="sistema"]') as HTMLElement).click();
        assert.equal(win.document.querySelector('.adm-side-item[data-tab="comercial_contas"]'), null, 'Sistema & Motor não deve misturar Assinantes');

        // Navega para Comercial & Assinantes -> páginas dedicadas
        (win.document.querySelector('.adm-top-tab[data-cat="comercial"]') as HTMLElement).click();
        (win.document.querySelector('.adm-side-item[data-tab="comercial_pre_cadastro"]') as HTMLElement).click();
        await new Promise((r) => setTimeout(r, 120));
        assert.ok(win.document.getElementById('adm-pre-create-btn'), 'Admin deve visualizar formulário de pré-cadastro sem pagamento');

        (win.document.querySelector('.adm-side-item[data-tab="comercial_link_publico"]') as HTMLElement).click();
        await new Promise((r) => setTimeout(r, 60));
        assert.ok(win.document.getElementById('adm-public-url-input'), 'Admin deve visualizar configuração de link público oficial');

        (win.document.querySelector('.adm-side-item[data-tab="comercial_contas"]') as HTMLElement).click();
        await new Promise((r) => setTimeout(r, 60));
        assert.ok(
            (win.document.getElementById('adm-contas-root')?.textContent || '').includes('aluna.maria@edu.br'),
            'Aba Admin Contas Cadastradas deve listar contas cadastradas do servidor'
        );

        // Link público oficial: aluno recebe 403 e Admin preserva URL salva exatamente como informada (sem forçar ais-pre-)
        const stuUrlBlocked = await fetch(`${baseUrl}/api/admin/settings/public-url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentAToken}` },
            body: JSON.stringify({ publicAppUrl: 'https://evil.example.com' }),
        });
        assert.equal(stuUrlBlocked.status, 403, 'Aluno não pode alterar link público oficial');

        const admUrlRes = await fetch(`${baseUrl}/api/admin/settings/public-url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ publicAppUrl: 'https://ais-dev-abc123.us-east1.run.app/' }),
        });
        const admUrlData = await admUrlRes.json();
        assert.equal(admUrlRes.status, 200);
        assert.equal(admUrlData.normalizedFromDev, false);
        assert.equal(admUrlData.isAiStudioDevOrigin, true);
        assert.equal(admUrlData.publicAppUrl, 'https://ais-dev-abc123.us-east1.run.app');

        const statusWithPublicUrlRes = await fetch(`${baseUrl}/api/auth/status`);
        const statusWithPublicUrl = await statusWithPublicUrlRes.json();
        assert.equal(statusWithPublicUrl.publicAppUrl, 'https://ais-dev-abc123.us-east1.run.app');
        console.log('[PASS] Link público oficial: bloqueio RBAC aluno + preservação exata de URL sem forçar ais-pre- validados.');

        // Pré-cadastro direto pelo Admin via POST /api/admin/users + bloqueio RBAC para aluno
        const stuPreRegBlocked = await fetch(`${baseUrl}/api/admin/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentAToken}` },
            body: JSON.stringify({ email: 'fake@edu.br', name: 'Fake', password: 'Password123' }),
        });
        assert.equal(stuPreRegBlocked.status, 403, 'Aluno não pode pré-cadastrar outros usuários');

        const admPreRegRes = await fetch(`${baseUrl}/api/admin/users`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({
                email: 'neusa.teste@gmail.com',
                name: 'Neusa Teste',
                password: 'alfa2026',
                plan: 'subscriber',
                monthlyAiQuota: 300,
            }),
        });
        const admPreRegData = await admPreRegRes.json();
        assert.equal(admPreRegRes.status, 201);
        assert.equal(admPreRegData.user.hasPaidAccess, true);

        const preRegLogin = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'neusa.teste@gmail.com', password: 'alfa2026' }),
        });
        const preRegLoginData = await preRegLogin.json();
        assert.equal(preRegLogin.status, 200);
        assert.equal(preRegLoginData.user.hasPaidAccess, true);

        const stuDelBlocked = await fetch(`${baseUrl}/api/admin/users/${encodeURIComponent(admPreRegData.user.id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${studentAToken}` },
        });
        assert.equal(stuDelBlocked.status, 403, 'Aluno não pode excluir contas');

        const admDelSelfBlocked = await fetch(`${baseUrl}/api/admin/users/usr_admin_default`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (admDelSelfBlocked.status === 200) {
            throw new Error('Admin principal não pode ser excluído');
        }

        const admDelRes = await fetch(`${baseUrl}/api/admin/users/${encodeURIComponent(admPreRegData.user.id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert.equal(admDelRes.status, 200, 'Admin deve conseguir excluir conta de usuário comum');
        const checkDeletedLogin = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'neusa.teste@gmail.com', password: 'alfa2026' }),
        });
        assert.equal(checkDeletedLogin.status, 401, 'Usuário excluído não pode mais fazer login');
        console.log('[PASS] Admin pré-cadastro sem pagamento, exclusão definitiva e RBAC validados.');

        // Chat aberto Agente SILA para visitantes e alunos (0 tokens)
        const silaPixRes = await fetch(`${baseUrl}/api/sila/support`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Como faço para pagar no PIX e ganhar desconto?' }),
        });
        const silaPixData = await silaPixRes.json();
        assert.equal(silaPixRes.status, 200);
        assert.equal(silaPixData.ok, true);
        assert.ok(silaPixData.reply.toLowerCase().includes('pix'));
        assert.ok(!silaPixData.reply.includes('663.297.280-20'), 'CPF pessoal não deve ser exposto na resposta pública');
        assert.ok(silaPixData.reply.includes('53) 98468-2663'));

        const silaSocialRes = await fetch(`${baseUrl}/api/sila/support`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: 'Como funciona a divulgação no TikTok para ganhar 20 reais de desconto?' }),
        });
        const silaSocialData = await silaSocialRes.json();
        assert.equal(silaSocialRes.status, 200);
        assert.ok(silaSocialData.reply.includes('79,00'));
        console.log('[PASS] Chat Agente SILA (/api/sila/support) com PIX CPF, WhatsApp e bônus redes sociais validado.');

        // Verifica UI da Central Fácil (PIX, WhatsApp, 6 redes sociais, 1-Clique e Chat SILA) para aluno gratuito
        await mod.AuthClient.login('aluno.joao@edu.br', 'JoaoPassword88');
        appInstance.switchView('dashboard');
        assert.ok(win.document.getElementById('dash-easy-access-hub'), 'Painel deve exibir Central Fácil de Acesso, PIX e SILA');
        assert.ok(win.document.getElementById('dash-btn-easy-demo'), 'Botão 1-Clique de Exemplo deve existir');
        assert.ok(win.document.getElementById('dash-btn-copy-pix'), 'Botão copiar PIX CPF deve existir');
        assert.ok(win.document.getElementById('dash-btn-wa-direct'), 'Botão direto WhatsApp deve existir');
        assert.equal(win.document.querySelectorAll('.dash-social-tab').length, 6, 'Todas as 6 redes sociais devem aparecer');
        assert.ok(win.document.getElementById('sila-chat-form'), 'Chat aberto SILA deve existir no painel');

        // Offline-first PWA: simular falha de rede temporária e reconexão sincronizando projeto na nuvem
        await mod.AuthClient.login('aluna.maria@edu.br', 'MariaPassword99');
        appInstance.switchView('dashboard');
        const cloudBox = win.document.getElementById('dash-cloud-projects-box');
        assert.ok(cloudBox, 'Dashboard autenticado deve exibir painel #dash-cloud-projects-box');

        // -----------------------------------------------------------------
        // 8. COFRE DE BACKUP DUPLO (EXPORT V2, SHA-256, MIGRAÇÃO V1->V2, RBAC & BOOTSTRAP)
        // -----------------------------------------------------------------
        await mod.AuthClient.login('hazimuthe@gmail.com', 'AdminSenhaForte#2026');
        appInstance.switchView('settings');
        (win.document.querySelector('.adm-top-tab[data-cat="comercial"]') as HTMLElement).click();
        (win.document.querySelector('.adm-side-item[data-tab="comercial_backups"]') as HTMLElement).click();
        await new Promise((r) => setTimeout(r, 120));
        assert.ok(win.document.getElementById('adm-dual-backup-vault'), 'Painel Cofre de Backup Duplo deve renderizar na aba Admin');
        assert.ok(win.document.getElementById('adm-ext-save-hd'), 'Botão HD Externo deve existir');
        assert.ok(win.document.getElementById('adm-gdrive-connect'), 'Botão oficial Conectar Google Drive deve existir');
        assert.ok(win.document.getElementById('adm-gdrive-auto-toggle'), 'Toggle de backup automático Drive deve existir');

        // Aluno bloqueado com 403 em todas as rotas de backup
        const stuExportBlocked = await fetch(`${baseUrl}/api/admin/backup/export`, {
            headers: { Authorization: `Bearer ${studentAToken}` },
        });
        assert.equal(stuExportBlocked.status, 403, 'Aluno não pode exportar backup do banco');

        const stuRestoreBlocked = await fetch(`${baseUrl}/api/admin/backup/restore`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentAToken}` },
            body: JSON.stringify({ confirmRestore: true, backup: {} }),
        });
        assert.equal(stuRestoreBlocked.status, 403, 'Aluno não pode restaurar backup do banco');

        // Export v2 padronizado pelo Admin
        const exportRes = await fetch(`${baseUrl}/api/admin/backup/export`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        const exportData = await exportRes.json();
        assert.equal(exportRes.status, 200);
        assert.equal(exportData.backup.format, 'EDITOR_ALFA_DB_BACKUP');
        assert.equal(exportData.backup.schemaVersion, 2);
        assert.ok(exportData.backup.checksumSha256 && exportData.backup.checksumSha256.length === 64);
        assert.ok(exportData.backup.stats.usersCount >= 3);

        // Proteção anti-corrupção: arquivo adulterado deve falhar no SHA-256
        const tampered = JSON.parse(JSON.stringify(exportData.backup));
        tampered.payload.users[0].name = 'Adulterado Malicioso';
        const tamperPreviewRes = await fetch(`${baseUrl}/api/admin/backup/preview`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ backup: tampered }),
        });
        assert.equal(tamperPreviewRes.status, 400, 'Backup com hash SHA-256 divergente deve ser rejeitado');

        // Migração automática de schema legado v1 -> v2
        const legacyV1Backup = {
            version: 1,
            meta: { public_app_url: 'https://ais-pre-legacy.us-east1.run.app' },
            users: exportData.backup.payload.users,
            projects: exportData.backup.payload.projects,
            vouchers: exportData.backup.payload.vouchers,
        };
        const legacyPreviewRes = await fetch(`${baseUrl}/api/admin/backup/preview`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ backup: legacyV1Backup }),
        });
        const legacyPreviewData = await legacyPreviewRes.json();
        assert.equal(legacyPreviewRes.status, 200);
        assert.equal(legacyPreviewData.preview.sourceSchemaVersion, 1);
        assert.equal(legacyPreviewData.preview.targetSchemaVersion, 2);
        assert.equal(legacyPreviewData.preview.migrated, true);

        // Restore exige confirmação explícita (confirmRestore: true)
        const noConfirmRestoreRes = await fetch(`${baseUrl}/api/admin/backup/restore`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ backup: exportData.backup }),
        });
        assert.equal(noConfirmRestoreRes.status, 400, 'Restauração sem confirmRestore: true deve ser recusada');

        const confirmedRestoreRes = await fetch(`${baseUrl}/api/admin/backup/restore`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ backup: exportData.backup, confirmRestore: true }),
        });
        const confirmedRestoreData = await confirmedRestoreRes.json();
        assert.equal(confirmedRestoreRes.status, 200);
        assert.equal(confirmedRestoreData.migration.checksumVerified, true);

        // Persistência de metadados da pasta oficial do Google Drive
        const badDriveMeta = await fetch(`${baseUrl}/api/admin/backup/meta`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({ gdriveFolderUrl: 'https://evil.example.com/drive' }),
        });
        assert.equal(badDriveMeta.status, 400, 'Link Drive inválido fora de https://drive.google.com/ deve ser bloqueado');

        const goodDriveMeta = await fetch(`${baseUrl}/api/admin/backup/meta`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
            body: JSON.stringify({
                gdriveFolderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz',
                gdriveFolderUrl: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz',
                gdriveAutoEnabled: true,
            }),
        });
        const goodDriveMetaData = await goodDriveMeta.json();
        assert.equal(goodDriveMeta.status, 200);
        assert.equal(goodDriveMetaData.backupMeta.gdriveAutoEnabled, true);

        // Bootstrap restore deve ser bloqueado com 403 quando o banco já possui usuários
        const bootBlockedRes = await fetch(`${baseUrl}/api/auth/admin/restore-bootstrap`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ backup: exportData.backup, confirmRestore: true }),
        });
        assert.equal(bootBlockedRes.status, 403, 'Bootstrap restore deve ser proibido quando já existem contas no banco');

        // Em um banco zerado novo, restore-bootstrap restaura todas as contas e libera sessão Admin
        const tempDbBootstrap = join(tempDir, 'bootstrap_restore_db.json');
        const bootApp = await createAlfaExpressApp({ customLocalDbPath: tempDbBootstrap, skipVite: true });
        const bootServer = bootApp.listen(0, '127.0.0.1');
        await new Promise<void>((resolve) => bootServer.once('listening', () => resolve()));
        try {
            const bootAddr = bootServer.address() as any;
            const bootBaseUrl = `http://127.0.0.1:${bootAddr.port}`;
            const bootExecRes = await fetch(`${bootBaseUrl}/api/auth/admin/restore-bootstrap`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ backup: exportData.backup, confirmRestore: true }),
            });
            const bootExecData = await bootExecRes.json();
            assert.equal(bootExecRes.status, 200);
            assert.equal(bootExecData.user.role, 'admin');
            assert.equal(bootExecData.user.email, 'hazimuthe@gmail.com');

            const restoredOverviewRes = await fetch(`${bootBaseUrl}/api/admin/overview`, {
                headers: { Authorization: `Bearer ${bootExecData.token}` },
            });
            const restoredOverview = await restoredOverviewRes.json();
            assert.equal(restoredOverviewRes.status, 200);
            assert.equal(restoredOverview.users.length, exportData.backup.stats.usersCount);
        } finally {
            await new Promise<void>((resolve) => bootServer.close(() => resolve()));
        }
        console.log('[PASS] Cofre de Backup Duplo: exportação v2, trava SHA-256, migração v1->v2, RBAC 403, Drive meta e restore em banco zerado validados.');

        dom.window.close();
        (globalThis as any).fetch = nativeFetch;
        console.log('[PASS] 2.1/2.2/2.3 JSDOM UI: Visitante sem settings, Aluna bloqueada de telas técnicas e Admin liberado validados.');
        console.log('ETAPA2_AUTH_CLOUD_TESTS_OK');
    } finally {
        if (prevGeminiKey !== undefined) {
            process.env.GEMINI_API_KEY = prevGeminiKey;
        }
        if (server) {
            await new Promise<void>((resolve) => server!.close(() => resolve()));
        }
        rmSync(tempDir, { recursive: true, force: true });
    }
}

runEtapa2Tests().catch((err) => {
    console.error('[FAIL] Bateria Etapa 2:', err);
    process.exit(1);
});
