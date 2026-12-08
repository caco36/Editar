import { COMMERCIAL_CONFIG, buildWhatsAppUrl, formatBrl } from "../config/CommercialConfig.js";

export type FaqActionType =
    | "open_login"
    | "open_register"
    | "demo"
    | "copy_pix"
    | "go_painel_pix"
    | "go_painel_social"
    | "go_recursos"
    | "go_parcerias"
    | "whatsapp";

export interface FaqSlideStep {
    title: string;
    caption: string;
    highlightTarget: string;
    mockupKind:
        | "header_entrar"
        | "modal_criar_conta"
        | "modal_senha_olho"
        | "painel_voucher"
        | "modal_google"
        | "whatsapp_suporte";
    videoSlotLabel?: string;
}

export interface FaqActionLink {
    type: FaqActionType;
    label: string;
    icon: string;
}

export interface FaqItemSpec {
    id: string;
    topicId: string;
    q: string;
    summary: string;
    steps: string[];
    tip?: string;
    keywords: string[];
    slides?: FaqSlideStep[];
    plannedMediaNote?: string;
    actions?: FaqActionLink[];
    codeSnippets?: Array<{
        id: string;
        title: string;
        targetTool: string;
        desc: string;
        code: string;
    }>;
}

export interface FaqTopicSpec {
    id: string;
    priority: number;
    title: string;
    shortTitle: string;
    icon: string;
    description: string;
    mediaStatus: "slides_ativos" | "roadmap_slides";
    mediaStatusLabel: string;
}

export const FAQ_TOPICS: FaqTopicSpec[] = [
    {
        id: "cadastramento",
        priority: 1,
        title: "1. Cadastramento, Login, Voucher & Problemas de Acesso",
        shortTitle: "1. Cadastramento & Login",
        icon: "fa-user-plus",
        description: "Passo a passo completo para criar conta, entrar com Google ou e-mail, ativar código (voucher) e resolver erros de senha.",
        mediaStatus: "slides_ativos",
        mediaStatusLabel: "Slides Interativos Ativos",
    },
    {
        id: "pix_descontos",
        priority: 2,
        title: "2. Pagamento via PIX, Oferta 24h & Desconto Divulgação",
        shortTitle: "2. PIX & Descontos",
        icon: "fa-pix",
        description: "Regras de valores (R$ 120, R$ 99 em 24h e R$ 79 divulgando nas redes), chave PIX CPF e envio de comprovante.",
        mediaStatus: "roadmap_slides",
        mediaStatusLabel: "Fila #2 para Slides/Vídeo",
    },
    {
        id: "modo_exemplo",
        priority: 3,
        title: "3. Modo Explorar Exemplo (Grátis · 1 Clique · 0 API)",
        shortTitle: "3. Modo Exemplo",
        icon: "fa-flask",
        description: "Como testar o TCC pronto antes de assinar, o que é liberado na demonstração e como sair desse modo.",
        mediaStatus: "roadmap_slides",
        mediaStatusLabel: "Fila #3 para Slides/Vídeo",
    },
    {
        id: "edithe_sumario",
        priority: 4,
        title: "4. Jornada Edithe, Criação do Sumário & Motor MPL",
        shortTitle: "4. Edithe & Sumário",
        icon: "fa-brain",
        description: "Módulo 1 (Curso e Fonte), conversa guiada (Passos A até I), escolha dos 10 temas, reescolha e cálculo MPL R=2300.",
        mediaStatus: "roadmap_slides",
        mediaStatusLabel: "Fila #4 para Slides/Vídeo",
    },
    {
        id: "editor_abnt",
        priority: 5,
        title: "5. Editor de Capítulos, Normas ABNT & Exportação PDF/DOCX",
        shortTitle: "5. Editor & ABNT",
        icon: "fa-file-lines",
        description: "Modo agrupado e 3 colunas simultâneas, geração com IA, Auditoria ABNT (0 tokens), referências NBR 6023 e exportação.",
        mediaStatus: "roadmap_slides",
        mediaStatusLabel: "Fila #5 para Slides/Vídeo",
    },
    {
        id: "nuvem_problemas",
        priority: 6,
        title: "6. Nuvem (PWA), Backup Local & Solução de Problemas",
        shortTitle: "6. Nuvem & Problemas",
        icon: "fa-cloud-arrow-up",
        description: "Como salvar e recuperar projetos no PC ou celular, Workfiles locais, ajustes de tela e suporte rápido.",
        mediaStatus: "roadmap_slides",
        mediaStatusLabel: "Fila #6 para Slides/Vídeo",
    },
    {
        id: "sila_parcerias",
        priority: 7,
        title: "7. Ecossistema SILA, Recursos Futuros & Parcerias",
        shortTitle: "7. SILA & Parcerias",
        icon: "fa-cubes",
        description: "Módulos em expansão (Plágio, Slides, Revisão), lista VIP com 50% vitalício, Afiliados e Trabalhe Conosco.",
        mediaStatus: "roadmap_slides",
        mediaStatusLabel: "Fila #7 para Slides/Vídeo",
    },
    {
        id: "suite_ferramentas",
        priority: 8,
        title: "8. Suíte SILA (Word ABNT, Planilha Pro, Slides & LaTeX)",
        shortTitle: "8. Suíte SILA",
        icon: "fa-toolbox",
        description: "Importação de arquivos (.pdf gov/IBGE, .docx, .xlsx, .csv, .tex), Modo Avulso vs Integrado, abas estilo Google Sheets, Modo Foco e envio entre ferramentas.",
        mediaStatus: "roadmap_slides",
        mediaStatusLabel: "Fila #8 para Slides/Vídeo",
    },
    {
        id: "macros_scripts",
        priority: 9,
        title: "9. Macros, Gravador & Scripts Seguros (0 Tokens)",
        shortTitle: "9. Macros & Scripts",
        icon: "fa-bolt",
        description: "Rotinas prontas com 1 clique, gravador de ações na Planilha e modelos testados para automatizar Planilha Pro e Word ABNT.",
        mediaStatus: "roadmap_slides",
        mediaStatusLabel: "Modelos Testados Prontos",
    },
];

export const FAQ_CATALOG: FaqItemSpec[] = [
    // =========================================================================
    // TÓPICO 1: CADASTRAMENTO, LOGIN, VOUCHER & PROBLEMAS DE ACESSO (SLIDES ATIVOS)
    // =========================================================================
    {
        id: "cad-criar-conta",
        topicId: "cadastramento",
        q: "Como fazer meu cadastramento pela primeira vez (E-mail e Senha)?",
        summary: "Você cria sua conta em menos de 1 minuto pelo botão ENTRAR no topo ou pelo Painel. Se já tiver um código de ativação (voucher), pode digitar no mesmo formulário.",
        steps: [
            "Clique no botão ENTRAR no canto superior direito (ou em 'Entrar / Criar Conta' no Painel).",
            "Na janela de acesso, clique na aba 'Criar Conta' (ao lado de 'Entrar').",
            "Preencha seu Nome Completo, um E-mail válido e defina uma Senha segura (mínimo de 6 a 8 caracteres).",
            "Dica importante: clique no ícone do 'olho' dentro do campo de senha para conferir exatamente o que digitou antes de confirmar.",
            "Se já tiver recebido um Código / Voucher do Administrador, preencha o campo opcional de Voucher; caso contrário, deixe em branco e clique em 'CRIAR CONTA E ENTRAR'.",
        ],
        tip: "Se preferir pagar antes de cadastrar, não há problema: você pode fazer o PIX sem cadastro e receber seu acesso/voucher pronto pelo WhatsApp.",
        keywords: ["cadastro", "cadastrar", "criar conta", "registro", "email", "senha", "primeiro acesso"],
        slides: [
            {
                title: "Passo 1 · Abrir a janela de Acesso",
                caption: "No cabeçalho superior direito ou no Painel inicial, clique em 'ENTRAR / CRIAR CONTA'.",
                highlightTarget: "Botão ENTRAR no topo",
                mockupKind: "header_entrar",
                videoSlotLabel: "Tutorial em Slides · Tela 1/4",
            },
            {
                title: "Passo 2 · Selecionar a aba 'Criar Conta'",
                caption: "Dentro do modal 'ACESSO GRUPO LETRA ALFA', alterne da aba 'Entrar' para 'Criar Conta' e informe Nome, E-mail e Senha.",
                highlightTarget: "Aba 'Criar Conta' + Campos obrigatórios",
                mockupKind: "modal_criar_conta",
                videoSlotLabel: "Tutorial em Slides · Tela 2/4",
            },
            {
                title: "Passo 3 · Conferir a senha e Voucher (se houver)",
                caption: "Use o ícone do olho no campo Senha para evitar erro de digitação e informe seu Voucher caso já possua um código.",
                highlightTarget: "Ícone do olho + Campo Voucher opcional",
                mockupKind: "modal_senha_olho",
                videoSlotLabel: "Tutorial em Slides · Tela 3/4",
            },
            {
                title: "Passo 4 · Confirmar e validar acesso",
                caption: "Clique em 'CRIAR CONTA E ENTRAR'. Se ainda não ativou o plano pago, você entrará no Painel para pagar via PIX ou inserir seu voucher depois.",
                highlightTarget: "Botão verde 'CRIAR CONTA E ENTRAR'",
                mockupKind: "painel_voucher",
                videoSlotLabel: "Tutorial em Slides · Tela 4/4",
            },
        ],
        actions: [
            { type: "open_register", label: "Abrir Tela de Criar Conta", icon: "fa-user-plus" },
            { type: "whatsapp", label: "Ajuda no WhatsApp", icon: "fa-whatsapp" },
        ],
    },
    {
        id: "cad-voucher-precadastro",
        topicId: "cadastramento",
        q: "Já paguei ou recebi um Código/Voucher ou pré-cadastro — como liberar meu acesso?",
        summary: "Existem duas formas simples de liberação: resgatando um código Voucher dentro da sua conta ou entrando diretamente com o e-mail e senha provisória enviados pelo Administrador.",
        steps: [
            "Caso tenha recebido um Código/Voucher (ex.: ALFA-PRO-2026): faça login com sua conta no sistema.",
            "No Painel logado, localize a caixa amarela 'Já recebeu seu Código (Voucher)?', cole o código em letras maiúsculas e clique em 'Ativar Código'.",
            "Caso o Administrador já tenha feito seu pré-cadastro após o pagamento: abra 'Entrar', digite o mesmo e-mail informado no WhatsApp e a senha provisória recebida.",
            "Assim que o plano for ativado, o botão azul 'Ir para Criação do Sumário' aparecerá imediatamente no topo do Painel.",
        ],
        tip: "Atenção ao copiar o voucher ou senha pelo WhatsApp: evite espaços extras no início ou no final e use o ícone do olho para conferir.",
        keywords: ["voucher", "codigo", "código", "ativar", "liberar", "pré-cadastro", "precadastro", "assinante"],
        slides: [
            {
                title: "Passo 1 · Entrar com sua conta ou pré-cadastro",
                caption: "Clique em 'ENTRAR', use a aba 'Entrar' com o e-mail cadastrado e confira a senha pelo ícone do olho.",
                highlightTarget: "Aba 'Entrar' + E-mail e Senha",
                mockupKind: "modal_senha_olho",
                videoSlotLabel: "Guia Voucher · Tela 1/3",
            },
            {
                title: "Passo 2 · Localizar a área amarela do Voucher",
                caption: "No Painel da conta gratuita, role até o bloco 'Já recebeu seu Código (Voucher)?', cole seu código e clique em 'Ativar Código'.",
                highlightTarget: "Campo Voucher + Botão Ativar Código",
                mockupKind: "painel_voucher",
                videoSlotLabel: "Guia Voucher · Tela 2/3",
            },
            {
                title: "Passo 3 · Se tiver erro na ativação, acione o suporte",
                caption: "Se o código aparecer como inválido ou expirado, envie seu e-mail e o comprovante no WhatsApp oficial para liberação imediata.",
                highlightTarget: "Atalho direto WhatsApp Oficial",
                mockupKind: "whatsapp_suporte",
                videoSlotLabel: "Guia Voucher · Tela 3/3",
            },
        ],
        actions: [
            { type: "open_login", label: "Entrar na Minha Conta", icon: "fa-right-to-bracket" },
            { type: "whatsapp", label: "Pedir Liberação no WhatsApp", icon: "fa-whatsapp" },
        ],
    },
    {
        id: "cad-erro-senha",
        topicId: "cadastramento",
        q: "Esqueci minha senha, deu 'E-mail ou senha inválidos' ou não consigo concluir o cadastro — o que fazer?",
        summary: "Os motivos mais comuns são digitação com espaço extra, diferença entre maiúsculas/minúsculas na senha ou tentativa de criar conta com um e-mail que já foi pré-cadastrado.",
        steps: [
            "Clique no ícone do olho ao lado do campo Senha para visualizar os caracteres digitados e eliminar espaços antes/depois do texto.",
            "Verifique se você clicou na aba certa: 'Entrar' (para quem já tem conta ou pré-cadastro) ou 'Criar Conta' (para novos cadastros).",
            "Se aparecer que o e-mail já existe, alterne para a aba 'Entrar' em vez de 'Criar Conta'.",
            "Caso tenha esquecido a senha ou precise redefinir sua senha provisória, chame o suporte no WhatsApp informando o e-mail da conta para redefinição segura pelo Administrador.",
        ],
        tip: "Se você ainda não conseguiu entrar mas quer conhecer o sistema agora, pode usar 'Testar TCC Exemplo (1 Clique)' enquanto aguarda o ajuste da senha.",
        keywords: ["esqueci", "senha", "erro", "invalido", "inválido", "nao consigo entrar", "não consigo", "problema cadastro"],
        slides: [
            {
                title: "Passo 1 · Conferir e-mail e senha visível",
                caption: "Ative o ícone do olho no campo Senha e verifique se não há espaço no final do e-mail ou erro de digitação.",
                highlightTarget: "Botão do olho no campo Senha",
                mockupKind: "modal_senha_olho",
                videoSlotLabel: "Solução de Acesso · Tela 1/3",
            },
            {
                title: "Passo 2 · Checar se a conta já existe",
                caption: "Se o sistema avisar que o e-mail já está cadastrado (ou se o Admin fez seu pré-cadastro), use a aba 'Entrar' e não 'Criar Conta'.",
                highlightTarget: "Alternar entre Entrar e Criar Conta",
                mockupKind: "modal_criar_conta",
                videoSlotLabel: "Solução de Acesso · Tela 2/3",
            },
            {
                title: "Passo 3 · Solicitar redefinição rápida no WhatsApp",
                caption: "Envie seu nome e e-mail no WhatsApp oficial para definirmos uma nova senha na hora e liberar seu acesso.",
                highlightTarget: "WhatsApp Suporte (53) 98468-2663",
                mockupKind: "whatsapp_suporte",
                videoSlotLabel: "Solução de Acesso · Tela 3/3",
            },
        ],
        actions: [
            { type: "open_login", label: "Tentar Entrar Novamente", icon: "fa-key" },
            { type: "whatsapp", label: "Redefinir pelo WhatsApp", icon: "fa-whatsapp" },
        ],
    },
    {
        id: "cad-google-login",
        topicId: "cadastramento",
        q: "Como funciona o botão 'Entrar com Google (1 Clique)'? Preciso de senha?",
        summary: "Quando o login Google está ativo no domínio oficial, você entra com 1 clique sem criar senha separada. Se o navegador bloquear pop-up ou estiver em prévia restrita, use E-mail e Senha normalmente.",
        steps: [
            "Clique em 'ENTRAR' e depois no botão 'ENTRAR COM GOOGLE (1 CLIQUE)' no topo da janela.",
            "Escolha sua conta Google na janela que abrir e autorize o acesso.",
            "Se o botão avisar que o login Google não está disponível na aba atual ou se seu navegador bloquear janelas pop-up, utilize as abas 'Entrar' ou 'Criar Conta' logo abaixo com o mesmo e-mail.",
            "Seu plano pago e projetos em nuvem ficam vinculados ao seu e-mail em ambos os métodos.",
        ],
        keywords: ["google", "1 clique", "oauth", "popup", "pop-up", "gmail"],
        slides: [
            {
                title: "Passo 1 · Botão Google no topo do modal",
                caption: "Clique em 'ENTRAR COM GOOGLE (1 CLIQUE)' para autenticar sem digitar senha.",
                highlightTarget: "Botão ENTRAR COM GOOGLE",
                mockupKind: "modal_google",
                videoSlotLabel: "Login Google · Tela 1/2",
            },
            {
                title: "Passo 2 · Alternativa segura por E-mail e Senha",
                caption: "Se houver bloqueio de pop-up no navegador ou se preferir login tradicional, use 'Criar Conta' ou 'Entrar' logo abaixo.",
                highlightTarget: "Formulário E-mail e Senha",
                mockupKind: "modal_criar_conta",
                videoSlotLabel: "Login Google · Tela 2/2",
            },
        ],
        actions: [
            { type: "open_login", label: "Abrir Janela de Login", icon: "fa-right-to-bracket" },
        ],
    },
    {
        id: "cad-o-que-libera",
        topicId: "cadastramento",
        q: "O que é liberado ao entrar com uma conta assinante ativa?",
        summary: "Você desbloqueia o ambiente completo do Editor Alfa com IA real (300 chamadas/mês no plano padrão), salvamento automático em nuvem e exportação ABNT sem marca ou bloqueios.",
        steps: [
            "Criação de Sumário estruturado com a Assistente Edithe (Passos A até I + 10 temas auditados).",
            "Motor MPL com cálculo proporcional de páginas e divisão automática de subcapítulos.",
            "Editor completo de elementos pré-textuais, textuais e pós-textuais com geração por IA e Auditoria ABNT (0 tokens).",
            "Exportação integral para PDF (A4 pronto para imprimir) e DOCX editável, além de sincronização na Nuvem entre computador e celular.",
        ],
        keywords: ["assinante", "liberado", "beneficios", "benefícios", "cota", "300", "plano ativo"],
        actions: [
            { type: "open_login", label: "Entrar / Ativar Conta", icon: "fa-unlock-keyhole" },
        ],
    },

    // =========================================================================
    // TÓPICO 2: PAGAMENTO VIA PIX, OFERTA 24H & DESCONTO DIVULGAÇÃO
    // =========================================================================
    {
        id: "pix-valores-24h",
        topicId: "pix_descontos",
        q: "Como funcionam os valores (R$ 120,00 vs R$ 99,00 em 24h vs R$ 79,00 divulgando)?",
        summary: "O valor padrão é R$ 120,00, mas ao acessar o portal inicia um cronômetro promocional de 24 horas reduzindo para R$ 99,00 — e pode cair para R$ 79,00 com divulgação nas redes sociais.",
        steps: [
            "Valor Normal (após 24h): " + formatBrl(COMMERCIAL_CONFIG.priceNormalBrl) + " (acesso completo + 300 gerações de IA/mês).",
            "Pagando em até 24 horas: " + formatBrl(COMMERCIAL_CONFIG.price24hBrl) + " direto via PIX.",
            "Até 24h + Divulgação (-R$ 20,00): " + formatBrl(COMMERCIAL_CONFIG.price24hWithSocialBrl) + " publicando em 1 rede social e enviando print + link no WhatsApp.",
            "Após o prazo de 24h, a divulgação ainda garante R$ 20,00 de desconto sobre o valor normal (saindo por " + formatBrl(COMMERCIAL_CONFIG.priceNormalWithSocialBrl) + ").",
        ],
        keywords: ["preco", "preço", "valor", "99", "79", "120", "24h", "promocao", "promoção", "desconto"],
        plannedMediaNote: "Slides com capturas da tabela de oferta e cronômetro previstos na atualização da Fila #2.",
        actions: [
            { type: "go_painel_pix", label: "Ver Tabela de Valores no Painel", icon: "fa-tags" },
        ],
    },
    {
        id: "pix-como-pagar",
        topicId: "pix_descontos",
        q: "Como pagar via PIX e preciso ter cadastro antes de fazer o pagamento?",
        summary: "Não precisa estar cadastrado antes para pagar. Solicite os dados do PIX diretamente no WhatsApp oficial, realize a transferência e envie o comprovante para receber sua liberação.",
        steps: [
            `Clique no botão de WhatsApp (${COMMERCIAL_CONFIG.whatsappDisplay}) para solicitar a chave/dados do PIX oficial.`,
            "Faça o PIX no aplicativo do seu banco conferindo o valor vigente no contador (R$ 99,00 em 24h ou R$ 79,00 se fizer a divulgação).",
            "Envie o comprovante na mesma conversa junto com seu nome e e-mail desejado.",
            "Você receberá seu Código/Voucher ou seu login já pronto e ativo para acessar imediatamente.",
        ],
        keywords: ["pix", "chave", "pagar", "pagamento", "comprovante", "sem cadastro"],
        actions: [
            { type: "copy_pix", label: "Solicitar Chave PIX no WhatsApp", icon: "fa-whatsapp" },
            { type: "whatsapp", label: "Enviar Comprovante no WhatsApp", icon: "fa-whatsapp" },
        ],
    },
    {
        id: "pix-divulgacao-20",
        topicId: "pix_descontos",
        q: "Como ganhar R$ 20,00 de desconto divulgando nas redes sociais?",
        summary: "Escolha uma das 6 redes disponíveis no Painel, copie a legenda pronta com o link do app, publique e mande o print + link da postagem no WhatsApp.",
        steps: [
            "No Painel, role até 'Ganhe R$ 20,00 de Desconto na Hora Divulgando nas Redes'.",
            "Escolha a rede de sua preferência: Instagram, TikTok, Kwai, YouTube, Facebook ou X.",
            "Clique em 'Copiar Texto + Link' — o sistema já gera a legenda pronta com o endereço oficial do Editor Alfa.",
            "Publique na rede escolhida, tire um print da postagem no ar e clique em 'Enviar Print + Link no WhatsApp (-R$ 20)' antes ou junto do comprovante PIX.",
        ],
        keywords: ["20", "desconto", "redes sociais", "instagram", "tiktok", "kwai", "youtube", "divulgar", "print"],
        actions: [
            { type: "go_painel_social", label: "Ir para Missão Divulgação", icon: "fa-share-nodes" },
        ],
    },
    {
        id: "pix-tempo-liberacao",
        topicId: "pix_descontos",
        q: "Quanto tempo demora para meu acesso ser liberado após enviar o comprovante?",
        summary: "A verificação do comprovante pelo WhatsApp é ágil: após a confirmação, você recebe na hora o código Voucher ou a confirmação do seu pré-cadastro ativo.",
        steps: [
            "Envie o comprovante em PDF ou imagem legível no WhatsApp oficial.",
            "Informe no mesmo atendimento o e-mail que você usou (ou quer usar) para acessar o Editor Alfa.",
            "Assim que receber seu Voucher ou confirmação de ativação, basta entrar no sistema e atualizar a página para acessar a Criação do Sumário.",
        ],
        keywords: ["tempo", "demora", "prazo", "ativacao", "ativação", "confirmacao", "confirmação"],
        actions: [
            { type: "whatsapp", label: "Falar no WhatsApp Agora", icon: "fa-whatsapp" },
        ],
    },

    // =========================================================================
    // TÓPICO 3: MODO EXPLORAR EXEMPLO (GRÁTIS · 1 CLIQUE · 0 API)
    // =========================================================================
    {
        id: "demo-como-funciona",
        topicId: "modo_exemplo",
        q: "Como funciona o botão 'Testar TCC Exemplo (1 Clique)' / 'Explorar Exemplo'?",
        summary: "Ele abre instantaneamente um TCC demonstrativo completo de Pedagogia (sobre Gamificação no Ensino Fundamental) dentro do Editor Alfa, sem exigir login e sem gastar API.",
        steps: [
            "Clique em 'Testar TCC Exemplo (1 Clique)' no Painel ou na aba Editor do Portal.",
            "O sistema carrega o Sumário completo em formato A4, o painel lateral de Auditoria e todos os capítulos preenchidos.",
            "Clique no botão 'EDITOR' no cabeçalho para navegar pela Capa, Folha de Rosto, Resumo, Abstract, Capítulos, Referências e Preview A4 ao vivo.",
        ],
        keywords: ["exemplo", "demo", "gratis", "grátis", "testar", "1 clique", "sem api"],
        plannedMediaNote: "Tour guiado em slides do TCC Exemplo previsto na Fila #3.",
        actions: [
            { type: "demo", label: "Testar TCC Exemplo Agora", icon: "fa-flask" },
        ],
    },
    {
        id: "demo-bloqueios",
        topicId: "modo_exemplo",
        q: "O que é liberado e o que fica bloqueado no Modo Exemplo?",
        summary: "Toda a navegação visual, visualização A4, zoom e leitura dos capítulos são livres, mas exportação, cópia de texto, salvamento e geração real de IA ficam bloqueados para proteger a cota.",
        steps: [
            "Liberado: explorar o Sumário A4, alternar entre abas do Editor (Preview A4, Menu & Editor e Desagrupar Abas), ajustar zoom e arrastar divisores de colunas.",
            "Bloqueado: seleção/cópia de texto (Ctrl+C), impressão/PDF, download DOCX, salvamento em nuvem e novos envios para a IA.",
            "Para destravar tudo para o seu próprio TCC, basta clicar em 'Fazer Login / Liberar' na faixa laranja do topo.",
        ],
        keywords: ["bloqueado", "copiar", "imprimir", "pdf", "docx", "modo exemplo", "restricao"],
    },
    {
        id: "demo-como-sair",
        topicId: "modo_exemplo",
        q: "Como sair do Modo Exemplo e voltar para a minha conta ou trabalho?",
        summary: "Use o botão 'Voltar ao Painel' na faixa laranja superior ou clique em 'NOVO TRABALHO / BOAS-VINDAS' no centro da tela.",
        steps: [
            "Se houver um rascunho seu salvo antes de testar o exemplo, o sistema preserva seus dados ao retornar.",
            "Na faixa de aviso laranja no topo da tela, clique em 'Voltar ao Painel' (ou em 'Fazer Login / Liberar').",
            "Se estiver usando sua conta assinante, você também pode entrar pelo menu flutuante azul e clicar em Resetar/Painel.",
        ],
        keywords: ["sair exemplo", "voltar painel", "fechar demo"],
    },

    // =========================================================================
    // TÓPICO 4: JORNADA EDITHE, CRIAÇÃO DO SUMÁRIO & MOTOR MPL
    // =========================================================================
    {
        id: "edithe-como-iniciar",
        topicId: "edithe_sumario",
        q: "Como iniciar um TCC do zero no Módulo 1 (Curso, Fonte e Analisar Temas)?",
        summary: "No Sumário, você preenche primeiro seu Curso/Graduação e escolhe a Fonte (Arial ou Times New Roman), depois aciona a Edithe para delimitar o tema cientificamente.",
        steps: [
            "Na tela de Boas-Vindas, clique em 'Iniciar Primeiro Passo' (ou edite diretamente o Módulo 1 na coluna esquerda).",
            "Digite o nome exato do seu Curso / Graduação (ex.: Pedagogia, Direito, Enfermagem, Engenharia de Software).",
            "Escolha a Fonte oficial do documento: Arial (base 2.300 caracteres/página) ou Times New Roman (base 2.500 caracteres/página).",
            "Clique no botão 'ANALISAR E SUGERIR TEMAS' para abrir a Jornada Edithe no centro da tela.",
        ],
        keywords: ["modulo 1", "módulo 1", "curso", "fonte", "arial", "times", "iniciar", "tcc do zero"],
        plannedMediaNote: "Slides da Jornada Edithe (Passos A até I) mapeados na Fila #4.",
    },
    {
        id: "edithe-passos-10-temas",
        topicId: "edithe_sumario",
        q: "Como funciona a conversa da Edithe (Passos A até I) e as 10 opções de tema?",
        summary: "A Edithe conduz uma entrevista metodológica em etapas rápidas para transformar sua ideia em um Tema-E fechado, Problema, Objetivo Geral e Objetivos Específicos antes de gerar 10 opções auditadas.",
        steps: [
            "Nos Passos A até I, você escolhe recorte, público/objeto, contexto e metodologia usando cliques rápidos (Sim/Não ou sugestões) ou texto próprio.",
            "Ao consolidar o Tema-E, a Edithe gera e audita 10 opções de pesquisa derivadas com escore de aderência e base bibliográfica RAG.",
            "Você escolhe uma opção provisória, visualiza a prévia metodológica completa e realiza o Aceite Definitivo.",
            "A partir do Aceite Definitivo, o sistema entrega o Tema no Módulo 2 e envia seus N Objetivos Específicos exatamente para gerar N capítulos de Desenvolvimento no Sumário.",
        ],
        keywords: ["edithe", "passos", "10 temas", "tema-e", "objetivos especificos", "matriz", "aceite"],
    },
    {
        id: "edithe-trocar-tema",
        topicId: "edithe_sumario",
        q: "Posso trocar de opção entre os 10 temas ou editar o curso depois?",
        summary: "Antes do Aceite Definitivo você tem 1 reescolha garantida entre as 10 opções e pode corrigir o curso uma vez. Após o Aceite Definitivo, a matriz fica travada para manter coerência 1:1 no trabalho.",
        steps: [
            "Ao clicar em uma das 10 opções, você vê a matriz metodológica completa antes de confirmar definitivamente.",
            "Se quiser comparar outro tema da lista, clique no botão de reescolha antes do Aceite Definitivo.",
            "Após confirmar o Aceite Definitivo, o Módulo 1 e o Tema ficam bloqueados contra edição manual avulsa para preservar a rastreabilidade ABNT até a conclusão.",
        ],
        keywords: ["trocar tema", "reescolha", "editar curso", "aceite definitivo", "travado"],
    },
    {
        id: "edithe-mpl-paginas",
        topicId: "edithe_sumario",
        q: "Como funciona o Controle de Páginas (MPL) e os cálculos R=2300 / R=2500?",
        summary: "Você define o total de páginas desejado no controle deslizante e o Motor MPL distribui automaticamente Introdução, capítulos de Desenvolvimento, subcapítulos e Conclusão em proporção acadêmica equilibrada.",
        steps: [
            "No Módulo 3 ('Configuração de Volume'), arraste o controle 'PÁGINAS (P)' para o tamanho exigido pela sua faculdade (ex.: 22, 30, 40 páginas).",
            "O sistema recalcula em tempo real a estimativa de caracteres com base na constante tipográfica (2.300 para Arial ou 2.500 para Times New Roman).",
            "Quando o semáforo do tema estiver verde, clique em 'PROCESSAR ESTRUTURA' para gerar o Sumário ABNT e passar pela auditoria do Agente Fiscal.",
        ],
        keywords: ["mpl", "paginas", "páginas", "2300", "2500", "processar estrutura", "subcapitulos"],
    },

    // =========================================================================
    // TÓPICO 5: EDITOR DE CAPÍTULOS, NORMAS ABNT & EXPORTAÇÃO PDF/DOCX
    // =========================================================================
    {
        id: "editor-abnt-regras",
        topicId: "editor_abnt",
        q: "Os textos, margens A4 e citações seguem rigorosamente as normas da ABNT?",
        summary: "Sim. O Editor Alfa aplica margens oficiais (3cm superior/esquerda e 2cm inferior/direita), hierarquia de títulos NBR 6024, sumário NBR 6027, citações NBR 10520 e referências NBR 6023.",
        steps: [
            "Pré-textuais obrigatórios pela NBR 14724 (Capa, Folha de Rosto, Resumo, Abstract e Sumário) já vêm estruturados, com suporte opcional a Ficha Catalográfica, Folha de Aprovação, Dedicatória, Agradecimentos e Epígrafe.",
            "No Sumário e nas seções textuais, níveis 1 e 2 respeitam caixa alta/negrito e níveis 3+ seguem normalização conforme padrão acadêmico.",
            "Na folha A4 do Editor, você visualiza paginação real em milímetros com numeração no canto superior direito a partir da Introdução.",
        ],
        keywords: ["abnt", "nbr", "14724", "6023", "10520", "6027", "margem", "a4", "normas"],
        plannedMediaNote: "Slides comparativos do Editor + Preview A4 + Exportação na Fila #5.",
    },
    {
        id: "editor-modos-abas",
        topicId: "editor_abnt",
        q: "Como usar as abas do Editor (Preview A4, Menu & Editor e Desagrupar Abas)?",
        summary: "Por padrão o Editor abre limpo (Menu à esquerda e Folha A4 ampliada à direita), mas você pode alternar para escrever focado ou marcar 'Desagrupar Abas' para ver todas as 3 colunas juntas.",
        steps: [
            "Aba 'Preview A4': exibe o menu de capítulos à esquerda (20%) e as folhas A4 paginadas em destaque.",
            "Aba 'Menu & Editor': alterna exclusivamente entre o menu de estrutura e a área de redação para máxima concentração.",
            "Checkbox 'Desagrupar Abas' (canto direito da barra): mostra Menu, Redação e Preview A4 simultaneamente em 3 colunas proporcionais redimensionáveis pelas alças laranjas.",
            "Use também o botão flutuante azul no canto inferior direito para recolher/abrir colunas ou ocultar o cabeçalho superior.",
        ],
        keywords: ["desagrupar abas", "preview a4", "colunas", "menu", "alca", "alça", "botao flutuante"],
    },
    {
        id: "editor-ia-auditoria",
        topicId: "editor_abnt",
        q: "Como funciona a geração com IA nos capítulos e o Checklist ABNT (0 tokens)?",
        summary: "Você pode gerar seções individualmente ou em lote respeitando o orçamento de caracteres do MPL, e depois rodar auditorias locais de ABNT, Referências e Originalidade sem gastar nenhum token de API.",
        steps: [
            "Dentro de qualquer capítulo textual ou pré-textual (Resumo, Abstract, Agradecimentos), clique no botão de geração assistida pela Edithe.",
            "As versões anteriores ficam registradas no Histórico de Versões para comparação e restauração a qualquer momento.",
            "Na barra lateral esquerda do Editor, clique em 'Checklist ABNT (0 tokens)', 'Referências NBR 6023' ou 'Originalidade Interna' para validar seu texto offline sem custo de API.",
        ],
        keywords: ["gerar capitulo", "checklist abnt", "0 tokens", "originalidade", "referencias", "historico"],
    },
    {
        id: "editor-exportar-pdf-docx",
        topicId: "editor_abnt",
        q: "Como exportar meu trabalho completo em PDF ou DOCX (Word)?",
        summary: "Com o sumário validado e sua conta assinante ativa, os botões IMPRIMIR / PDF e DOCX aparecem no cabeçalho superior (e no menu flutuante).",
        steps: [
            "Verifique se todos os capítulos desejados estão preenchidos e revisados no Preview A4.",
            "Para Word editável, clique em 'DOCX' no cabeçalho superior — o arquivo é baixado já formatado com margens ABNT, títulos e referências.",
            "Para PDF final de entrega/impressão, clique em 'IMPRIMIR / PDF' e selecione 'Salvar como PDF' sem cabeçalhos/rodapés extras do navegador.",
        ],
        keywords: ["exportar", "pdf", "docx", "word", "imprimir", "baixar", "download"],
    },
    {
        id: "editor-rag-nbr6023-originalidade",
        topicId: "editor_abnt",
        q: "Como usar a Busca Bibliográfica (RAG), Cadastro Manual NBR 6023 e Auditoria de Originalidade?",
        summary: "No Editor Alfa você pode pesquisar obras reais, cadastrar referências manualmente já formatadas na ABNT NBR 6023 e auditar citações diretas/indiretas e originalidade interna sem gastar tokens extras.",
        steps: [
            "Clique no botão de inserir referência/citação na barra do editor para abrir a busca bibliográfica integrada ou o formulário de Cadastro Manual NBR 6023 (Livro, Artigo, Site, Lei ou TCC).",
            "Conforme preenche Autor, Ano, Título, Cidade e Editora/URL, a prévia formatada na NBR 6023 aparece em tempo real para inserir no texto e na lista final de Referências.",
            "Na aba de Auditoria (0 tokens), confira automaticamente citações órfãs, parágrafos fora do padrão e indicadores de originalidade interna antes de exportar.",
        ],
        keywords: ["rag", "busca bibliografica", "bibliográfica", "cadastro manual", "nbr 6023", "originalidade", "citacoes", "citações"],
    },

    // =========================================================================
    // TÓPICO 6: NUVEM (PWA), BACKUP LOCAL & SOLUÇÃO DE PROBLEMAS
    // =========================================================================
    {
        id: "nuvem-pwa-sync",
        topicId: "nuvem_problemas",
        q: "Como salvar meus trabalhos na Nuvem e continuar no computador ou celular (PWA)?",
        summary: "Contas autenticadas possuem sincronização automática com o servidor e podem salvar ou abrir projetos em qualquer dispositivo com o mesmo login.",
        steps: [
            "Entre com o mesmo e-mail e senha no computador ou no celular (inclusive instalando o aplicativo PWA pela barra do navegador).",
            "No Painel logado, clique em 'Salvar Trabalho Atual na Nuvem' dentro do bloco 'Meus Projetos na Nuvem'.",
            "Em outro aparelho, entre na mesma conta, clique em 'Atualizar' e depois em 'Abrir' no projeto salvo para continuar exatamente de onde parou.",
        ],
        keywords: ["nuvem", "pwa", "celular", "computador", "sincronizar", "salvar projeto"],
        plannedMediaNote: "Slides de instalação PWA e restauração de backup mapeados na Fila #6.",
    },
    {
        id: "nuvem-backup-workfiles",
        topicId: "nuvem_problemas",
        q: "Para que serve a Central de Backup (Workfiles) e o backup do Administrador?",
        summary: "Além da nuvem, a barra lateral esquerda do Sumário permite salvar cópias locais instantâneas (Workfiles), e o Administrador conta com exportação/restauração completa do banco para HD ou Google Drive.",
        steps: [
            "Na coluna esquerda da tela do Sumário, role até 'Central de Backup (Workfiles)', dê um nome ao ponto de restauração e clique no botão verde de disquete.",
            "Para restaurar um ponto salvo anteriormente, clique sobre ele na lista logo abaixo.",
            "Dentro de Configurações > Comercial & Assinantes > Backup, o Administrador pode exportar ou restaurar cópias completas do banco.",
        ],
        keywords: ["backup", "workfiles", "restaurar", "hd externo", "google drive"],
    },
    {
        id: "prob-layout-erro",
        topicId: "nuvem_problemas",
        q: "Alguma coluna ficou escondida ou a folha A4 parece pequena/cortada — como ajustar?",
        summary: "As colunas são proporcionais e possuem ajuste automático de escala A4. Se recolheu uma coluna sem querer ou arrastou demais uma alça, basta restaurar a tela padrão.",
        steps: [
            "Clique no botão flutuante azul no canto inferior direito da tela e escolha 'Tela Normal Padrão' (ou reabra Coluna Esquerda / Direita).",
            "Para ajustar manualmente a largura de qualquer coluna, arraste a alça laranja vertical entre as colunas — a folha A4 central se redimensiona sozinha para nunca cortar ou sobrepor.",
            "No Preview A4 do Editor, clique nos botões '+' ou '-' para dar zoom manual ou deixe no ajuste automático.",
        ],
        keywords: ["coluna escondida", "tela", "zoom", "sobreposicao", "sobreposição", "restaurar", "tela normal"],
    },

    // =========================================================================
    // TÓPICO 7: ECOSSISTEMA SILA, RECURSOS FUTUROS & PARCERIAS
    // =========================================================================
    {
        id: "sila-ecossistema",
        topicId: "sila_parcerias",
        q: "O que faz parte do ecossistema SILA (Grupo Letra Alfa) além do Editor Alfa?",
        summary: "O SILA conecta o Editor Alfa e o Site Letra Alfa a uma suíte completa em expansão para todas as etapas da pesquisa científica, da busca bibliográfica à banca de defesa.",
        steps: [
            "Núcleo Ativo Hoje: Editor Alfa (Criação de Sumário, Edithe, Motor MPL, Editor ABNT, Auditorias 0 tokens, Nuvem e Exportação PDF/DOCX).",
            "Expansão em Andamento (aba Recursos): Analisador de Argumentação, Verificador de Plágio Integrado, Integração Zotero/Mendeley, Gerador de Slides para Defesa, Criador de Pôster Científico e Serviços Humanos.",
        ],
        keywords: ["sila", "ecossistema", "plagio", "plágio", "slides", "defesa", "zotero", "mendeley", "recursos"],
        plannedMediaNote: "Apresentação em slides de cada módulo SILA prevista na Fila #7.",
        actions: [
            { type: "go_recursos", label: "Ver Todos os Módulos em Recursos", icon: "fa-star" },
        ],
    },
    {
        id: "sila-lista-vip",
        topicId: "sila_parcerias",
        q: "Como garantir 50% de desconto vitalício nos próximos módulos do SILA?",
        summary: "Basta preencher o formulário rápido 'Seja o Primeiro a Saber!' no final da aba Recursos para registrar sua reserva VIP sem custo.",
        steps: [
            "Acesse a aba 'Recursos' no menu superior do Portal.",
            "Role até o bloco de Captação VIP ('50% OFF VITALÍCIO') e informe nome, e-mail, WhatsApp e curso.",
            "Seu cadastro reserva prioridade no lançamento e cupom de 50% de desconto vitalício nos módulos avançados.",
        ],
        keywords: ["vip", "50%", "desconto vitalicio", "vitalício", "lancamento", "lançamento"],
        actions: [
            { type: "go_recursos", label: "Ir para Cadastro VIP (50% OFF)", icon: "fa-bolt" },
        ],
    },
    {
        id: "sila-parcerias-afiliados",
        topicId: "sila_parcerias",
        q: "Como funciona o programa de Afiliados e vagas no Grupo Letra Alfa?",
        summary: "Educadores, criadores de conteúdo, revisores e desenvolvedores podem se cadastrar pela aba Parcerias para indicar o sistema com comissão ou integrar a equipe.",
        steps: [
            "Acesse a aba 'Parcerias' no menu superior do Portal.",
            "Escolha 'Quero ser Afiliado!' para divulgação com comissões ou 'Cadastrar para Vagas' em Trabalhe Conosco.",
            "Preencha seus dados de contato e área de atuação para retorno da nossa equipe.",
        ],
        keywords: ["afiliado", "parceria", "parcerias", "comissao", "comissão", "trabalhe conosco", "vagas"],
        actions: [
            { type: "go_parcerias", label: "Abrir Aba Parcerias", icon: "fa-handshake" },
        ],
    },

    // =========================================================================
    // TÓPICO 8: SUÍTE SILA (WORD, PLANILHA, SLIDES & LATEX)
    // =========================================================================
    {
        id: "suite-avulso-integrado",
        topicId: "suite_ferramentas",
        q: "Qual a diferença entre 'Uso Avulso' e 'Integrado ao Alfa' nas 4 ferramentas?",
        summary: "Cada ferramenta (Word ABNT, Planilha Pro, Slides ABNT e LaTeX ABNT) pode funcionar como aplicativo independente para trabalhos rápidos ou conectada diretamente ao seu TCC no Editor Alfa.",
        steps: [
            "No topo de cada ferramenta, escolha '🔓 Avulso' para criar trabalhos paralelos sem alterar o TCC atual do Editor Alfa.",
            "Escolha '🔗 Integrado ao Alfa' quando quiser importar capítulos do TCC, enviar tabelas/gráficos da Planilha ou devolver textos revisados direto para o capítulo ativo.",
            "Se quiser tela máxima independente, clique em '↗ Avulso' (ou '↗ Aba Avulsa') para abrir a ferramenta em uma nova aba do navegador.",
        ],
        tip: "Todo conteúdo criado em qualquer módulo fica salvo localmente no seu navegador mesmo se você fechar a aba.",
        keywords: ["avulso", "integrado", "word abnt", "planilha pro", "slides", "latex", "hub sila", "sincronizar"],
    },
    {
        id: "suite-novo-importar",
        topicId: "suite_ferramentas",
        q: "Como criar um novo trabalho ou importar arquivos prontos (.pdf, .docx, .xlsx, .csv, .txt, .html, .tex)?",
        summary: "Todas as 4 ferramentas possuem os botões '✨ Novo' e '📥 Importar / 📂 Importar' no topo, incluindo leitor local de PDF (documentos do governo, IBGE, artigos) 100% no navegador sem gastar tokens de IA.",
        steps: [
            "No Word ABNT: clique em '✨ Novo' para modelos em branco/MATER/TCC/Artigo, ou em '📥 Importar' para abrir .pdf, .docx, .txt, .md, .html ou colar texto já pronto.",
            "Na Planilha Pro: clique em '📄 Nova' para limpar ou criar nova página, ou em '📥 Importar' para carregar tabelas de .pdf (com seleção de página e pré-visualização), .xlsx, .csv, .tsv, .txt, tabelas HTML ou .docx.",
            "Nos Slides ABNT e LaTeX ABNT: use '✨ Novo' e '📂 Importar' para transformar documentos .pdf/.docx/.txt/.md/.html/.tex em slides de defesa ou documento abnTeX2.",
        ],
        tip: "Na importação de PDF para Planilha, o leitor reconstrói colunas e linhas automaticamente pelas coordenadas do documento e deixa você escolher qual página importar.",
        keywords: ["novo", "importar", "pdf", "governo", "ibge", "docx", "xlsx", "csv", "txt", "html", "tex", "word", "excel", "anexar"],
    },
    {
        id: "suite-modo-foco-hub",
        topicId: "suite_ferramentas",
        q: "Como ativar e desativar o Modo Foco usando o Hub SILA ou atalhos?",
        summary: "O Modo Foco oculta barras laterais e cabeçalhos extras para ampliar a área de escrita ou cálculo. No Hub SILA flutuante, o botão fica verde enquanto o foco está ativo.",
        steps: [
            "Clique no botão azul '⛶ Focar' no canto superior direito da ferramenta (ou pressione a tecla F11).",
            "Para sair do Modo Foco, clique no botão verde 'Desativar Modo Foco' dentro do Hub SILA ou use a pílula flutuante no topo / tecla Esc.",
            "O Hub SILA também permite alternar rapidamente entre Alfa, Word, Planilha, Slides e LaTeX sem perder seu texto.",
        ],
        keywords: ["foco", "modo foco", "f11", "esc", "hub", "hub sila", "verde", "desativar foco", "tela cheia"],
    },
    {
        id: "suite-planilha-sheets",
        topicId: "suite_ferramentas",
        q: "Como funcionam a Planilha Pro gratuita, abas coloridas estilo Google Sheets, fórmulas e gráficos?",
        summary: "Qualquer visitante pode abrir a Planilha Pro, digitar nas células, testar fórmulas e formatações sem custo. Ao conectar sua conta gratuita (Google ou e-mail), você libera importação de PDF/Excel, Macros/Scripts e exportações.",
        steps: [
            "Mesmo deslogado: digite valores na grade, teste fórmulas (=SOMA, =MÉDIA, =MÍN, =MÁX, =CONT, =SE), use abas coloridas, negrito e bordas ABNT livremente.",
            "Ao fazer login gratuito: ficam liberados '📥 Importar' (.pdf/.xlsx/.csv/.docx), '⚡ Scripts' e '🔴 Gravar', '📦 Bloco/Blocos' e exportações PNG 3x / PDF / CSV / LaTeX / Word / Slides.",
            "No rodapé da planilha, clique em '+' para adicionar páginas, em '☰' para listar todas as abas ou clique em '▾' para renomear, duplicar, mover ou colorir.",
            "Selecione os dados e clique em '→ Tabela ABNT' ou '→ Gráfico ABNT' para gerar a figura/tabela pronta e enviar com 1 clique para Word, Slides ou TCC.",
        ],
        keywords: ["gratis", "grátis", "gratuito", "login", "google sheets", "abas coloridas", "formulas", "fórmulas", "soma", "media", "pdf", "grafico", "tabela"],
    },
    {
        id: "suite-word-tsac-fiscal",
        topicId: "suite_ferramentas",
        q: "Como usar o MATER (Estrutura Fractal), Catálogo de Obras, Notas de Rodapé e Fiscal ABNT no Word ABNT?",
        summary: "O Word ABNT mede folhas A4 reais (210x297 mm) e traz a estrutura fractal MATER em 9 camadas (MATER 1 a MATER 9) integrada ao catálogo de referências, notas de rodapé 10pt, comentários e auditor Fiscal ABNT.",
        steps: [
            "MATER — Estrutura Fractal: na aba 'Início' ou pelo atalho Alt+1 até Alt+9, marque cada parágrafo de MATER 1 a MATER 9 (da abertura conceitual à citação longa 4 cm em MATER 7, análise pós-citação em MATER 8 e fechamento em MATER 9).",
            "Referências e Notas: abra a aba 'Referências' para cadastrar obras no Catálogo, gerar lista NBR 6023 automática, conferir citações órfãs ou inserir Nota de Rodapé formatada em 10pt simples.",
            "Revisão e Fiscal ABNT: use Comentários coloridos (que não saem na impressão), Normalizar Espaços, Pontuação Final e o painel Fiscal ABNT à direita para conferir sua nota de conformidade.",
            "Atalho de produtividade: pressione Ctrl+K para abrir a Paleta de Comandos e acessar qualquer ação pelo nome.",
        ],
        keywords: ["word abnt", "mater", "estrutura fractal", "mater 1", "mater 9", "fiscal abnt", "catalogo", "catálogo", "notas de rodape", "comentarios", "ctrl+k", "paginacao"],
    },
    {
        id: "suite-mater-fractal-conceito",
        topicId: "suite_ferramentas",
        q: "O que é o MATER — Estrutura Fractal e o conceito 'Do Token ao Corpo'?",
        summary: "MATER (Método Argumentativo de Textualização Estruturada e Recursiva) — A estrutura que gera estruturas. Sob o lema 'Do Token ao Corpo: a semente dando corpo ao trabalho acadêmico', cada texto nasce de unidades menores que se encaixam como uma Matrioska Dimensional.",
        steps: [
            "Semente (Token) → Matriz (Página): cada ideia inicial (embrião) ingressa no ambiente da página A4, onde ganha forma lógica e rigor ABNT.",
            "Matrioska Dimensional: assim como bonecas russas encaixadas, o trabalho completo contém seções, que contêm módulos de desenvolvimento estruturados nas 9 camadas sequenciais (MATER 1 a MATER 9).",
            "Na prática do Word ABNT: use o botão 'MATER' na aba Ajuda (ou o seletor MATER 1..9 na aba Início) para visualizar cada camada da estrutura sem perder a fluidez da escrita.",
        ],
        tip: "MATER 7 (Citação direta longa) e MATER 8 (Análise pós-citação) caminham juntos: toda evidência citada ganha voz crítica logo abaixo.",
        keywords: ["mater", "fractal", "matrioska", "token ao corpo", "semente", "utero", "matriz", "estrutura fractal", "mater 1", "mater 8"],
    },
    {
        id: "suite-planilha-blocos-export",
        topicId: "suite_ferramentas",
        q: "Como usar o Construtor de Tabelas/Quadros IBGE, Biblioteca de Blocos Salvos e Exportação PNG 3x / LaTeX?",
        summary: "Além da grade estilo Google Sheets, a Planilha Pro possui Construtor ABNT dedicado para Tabelas (IBGE abertas) e Quadros fechados, biblioteca de blocos reutilizáveis e exportação em alta resolução.",
        steps: [
            "Na aba '🧮 Planilha & Fórmulas', selecione uma região e clique em '💾 Salvar Bloco' para guardar tabelas frequentes e recarregá-las depois em '📂 Blocos'.",
            "Na aba '📋 Construtor Tabelas ABNT', alterne entre Tabela IBGE (bordas abertas nas laterais) e Quadro ABNT (bordas fechadas), defina Numeração, Título acima, Fonte abaixo e Nota.",
            "Na aba '📈 Gráficos Acadêmicos', personalize gráficos de barras, linhas, pizza ou dispersão e clique em PNG 3x, PDF, CSV ou ∑ LaTeX (Booktabs).",
        ],
        keywords: ["blocos salvos", "salvar bloco", "quadro abnt", "tabela ibge", "booktabs", "png 3x", "exportar planilha", "grafico abnt"],
    },
    {
        id: "suite-slides-completo",
        topicId: "suite_ferramentas",
        q: "Como montar, apresentar (F5) e exportar apresentações de defesa nos Slides ABNT?",
        summary: "O módulo Slides ABNT cria apresentações 16:9 prontas para banca de TCC ou seminário, com cronômetro de apresentação, notas do apresentador e exportação em PowerPoint (.pptx) editável.",
        steps: [
            "Escolha entre os botões '✨ Novo' (em branco ou Estrutura Defesa TCC com 10 slides), '📚 Roteiros', '📂 Importar' (.docx/.txt/.md/.html) ou '📥 TCC Alfa' (para gerar slides direto do seu TCC).",
            "Use '📊 Puxar Planilha' para trazer automaticamente o último gráfico 3x ou tabela ABNT criada na Planilha Pro.",
            "Escolha o tema visual 16:9 no inspetor à direita, adicione Notas do Apresentador em cada slide e clique em '▶ Apresentar' (ou F5) para exibir em tela cheia com cronômetro.",
            "Exporte clicando em '💾 PPTX' (PowerPoint editável), '📄 PDF' ou '🌐 HTML' (arquivo único que funciona offline em qualquer computador).",
        ],
        keywords: ["slides", "slides abnt", "defesa", "banca", "pptx", "powerpoint", "f5", "apresentar", "notas do apresentador"],
    },
    {
        id: "suite-latex-completo",
        topicId: "suite_ferramentas",
        q: "Como usar o LaTeX ABNT para equações numeradas, tabelas Booktabs e documentos abnTeX2 (.tex)?",
        summary: "O módulo LaTeX ABNT oferece duas frentes sem gastar tokens: editor visual de equações matemáticas com numeração ABNT à direita e editor completo de documento .tex (abnTeX2) com prévia A4.",
        steps: [
            "Na aba '∑ Equações ABNT', escolha uma das 10 fórmulas prontas ou digite LaTeX livremente, defina a numeração '(1)' à direita, título/fonte ABNT e baixe em PNG 3x ou envie direto para Word ABNT / Slides.",
            "Clique em '📊 Puxar Tabela' para converter automaticamente a última tabela da Planilha Pro em código LaTeX padrão \\toprule / \\midrule / \\bottomrule (Booktabs).",
            "Na aba '📄 Documento .tex', edite o código completo em classe abntex2 ou article, importe arquivos .tex/.docx/.txt/.md ou baixe o arquivo .tex pronto para Overleaf/MiKTeX.",
        ],
        keywords: ["latex", "abntex2", "tex", "equacoes", "equações", "booktabs", "overleaf", "mathjax", "formulas matematicas"],
        codeSnippets: [
            {
                id: "lx-eq-padrao",
                title: "Desvio Padrão Amostral (LaTeX ABNT)",
                targetTool: "LaTeX ABNT",
                desc: "Cole na aba ∑ Equações ABNT para renderizar fórmula estatística completa com numeração à direita.",
                code: "s = \\sqrt{\\frac{\\sum_{i=1}^{n} (x_i - \\bar{x})^2}{n - 1}}"
            },
            {
                id: "lx-citacao-abntex",
                title: "Seção + Citação Longa (abnTeX2)",
                targetTool: "LaTeX ABNT",
                desc: "Cole dentro do corpo da aba 📄 Documento .tex para criar uma seção com citação direta de 4 cm.",
                code: "\\section{Referencial Teórico}\nSegundo \\citeonline{silva2025}, a padronização científica garante reprodutibilidade.\n\\begin{citacao}\nA normalização documental segundo a ABNT organiza a comunicação acadêmica com rigor e clareza metodológica.\n\\end{citacao}"
            }
        ],
    },

    // =========================================================================
    // TÓPICO 9: MACROS, GRAVADOR & SCRIPTS SEGUROS (0 TOKENS)
    // =========================================================================
    {
        id: "scripts-como-funciona",
        topicId: "macros_scripts",
        q: "Como funcionam as Macros e Scripts seguros dentro da Planilha Pro e do Word ABNT?",
        summary: "São automações locais (0 tokens) que executam rotinas repetitivas em 1 clique. O código roda em ambiente isolado (sandbox), sem acesso à rede ou dados externos, e no Word ABNT tudo pode ser desfeito com Ctrl+Z.",
        steps: [
            "Na Planilha Pro: clique em '⚡ Scripts' para rodar rotinas prontas (Cabeçalho ABNT, Destacar Média, Somar Colunas, Remover Linhas Vazias) ou criar e salvar seus scripts no navegador.",
            "Gravador de Macro (Planilha Pro): clique em '🔴 Gravar', aplique formatações ou digite valores normalmente e depois clique em '⏹ Parar' — o sistema gera o código da macro automaticamente para você salvar.",
            "No Word ABNT: clique em '⚡ Scripts' na barra superior (ou Ctrl+K → 'Macros e Scripts seguros') para rodar rotinas como Limpar Texto Colado, Converter Citações >3 Linhas para 4cm e Títulos em Caixa Alta.",
        ],
        tip: "Se algo não ficar como esperava no Word ABNT, basta apertar Ctrl+Z para desfazer toda a execução do script de uma vez.",
        keywords: ["script", "scripts", "macro", "macros", "gravar", "gravador", "automacao", "automação", "sandbox", "ctrl+z"],
    },
    {
        id: "scripts-modelos-planilha",
        topicId: "macros_scripts",
        q: "Modelos prontos e testados de Scripts para copiar na Planilha Pro",
        summary: "Copie qualquer modelo abaixo, clique em '⚡ Scripts' → '💻 Editor de Scripts' na Planilha Pro, cole o código e clique em '▶ Executar Agora' ou '💾 Salvar Script'.",
        steps: [
            "Escolha abaixo o modelo desejado e clique em 'Copiar Script'.",
            "Na Planilha Pro, abra '⚡ Scripts' → aba '💻 Editor de Scripts'.",
            "Cole o código no campo de edição, dê um nome e clique em '💾 Salvar Script' ou '▶ Executar Agora'.",
        ],
        tip: "Todos os 4 modelos abaixo foram testados com o motor real da Planilha Pro e usam funções seguras como setCell, formatRange, borderRange e addSheet.",
        keywords: ["modelos planilha", "script planilha", "estatistica", "estatística", "likert", "aba resumo", "numeracao", "borda abnt"],
        codeSnippets: [
            {
                id: "pl-estat-descritiva",
                title: "Estatística Descritiva na Seleção",
                targetTool: "Planilha Pro",
                desc: "Gera automaticamente abaixo da seleção linhas com N, Soma, Média, Mínimo e Máximo usando fórmulas em português.",
                code: "var s = getSelection();\nvar base = s.r2 + 2;\nvar ini = cellId(s.r1, s.c1), fim = cellId(s.r2, s.c1);\nvar labels = [\"N (Contagem)\", \"Soma\", \"Média\", \"Mínimo\", \"Máximo\"];\nvar fms = [\"=CONT(\" + ini + \":\" + fim + \")\", \"=SOMA(\" + ini + \":\" + fim + \")\", \"=MÉDIA(\" + ini + \":\" + fim + \")\", \"=MÍN(\" + ini + \":\" + fim + \")\", \"=MÁX(\" + ini + \":\" + fim + \")\"];\nlabels.forEach(function(lb, i){\n  setCell(cellId(base + i, Math.max(0, s.c1 - 1)), lb);\n  setCell(cellId(base + i, s.c1), fms[i]);\n  formatRange(cellId(base + i, Math.max(0, s.c1 - 1)), cellId(base + i, s.c1), { bold: i === 2, bg: \"#f8fafc\" });\n});\nlog(\"Resumo estatístico criado abaixo de \" + ini + \":\" + fim);"
            },
            {
                id: "pl-classificar-faixas",
                title: "Classificar Desempenho (Baixo / Médio / Alto)",
                targetTool: "Planilha Pro",
                desc: "Lê os números da coluna B e preenche uma nova coluna Classificação colorida automaticamente (>=70 Alto, >=40 Médio).",
                code: "var b = getUsedBounds();\nif (!b) { toast(\"Preencha dados primeiro.\", \"warn\"); } else {\n  var outCol = b.cMax + 1;\n  setCell(cellId(0, outCol), \"Classificação\");\n  formatRange(cellId(0, outCol), cellId(0, outCol), { bold: true, align: \"center\", bg: \"#eff6ff\" });\n  for (var r = 1; r <= b.rMax; r++) {\n    var n = toNum(evalCell(r, 1));\n    if (!isNaN(n)) {\n      var cat = n >= 70 ? \"Alto\" : (n >= 40 ? \"Médio\" : \"Baixo\");\n      var bg = n >= 70 ? \"#dcfce7\" : (n >= 40 ? \"#fef3c7\" : \"#fee2e2\");\n      setCell(cellId(r, outCol), cat);\n      formatRange(cellId(r, outCol), cellId(r, outCol), { align: \"center\", bg: bg });\n    }\n  }\n  log(\"Classificação aplicada na coluna \" + (outCol + 1));\n}"
            },
            {
                id: "pl-aba-resumo",
                title: "Criar Aba Resumo Automática",
                targetTool: "Planilha Pro",
                desc: "Cria uma nova aba com o cabeçalho e primeiras linhas da aba atual, cabeçalho azul e 1ª linha fixada.",
                code: "var b = getUsedBounds();\nvar vals = b ? getRange(\"A1\", cellId(Math.min(b.rMax, 4), b.cMax)) : [[\"Indicador\", \"Valor\"]];\nvar nome = addSheet(\"Resumo \" + Date.now().toString().slice(-3));\nvals.forEach(function(row, r){\n  row.forEach(function(v, c){ setCell(cellId(r, c), v); });\n});\nformatRange(\"A1\", cellId(0, Math.max(1, vals[0].length - 1)), { bold: true, bg: \"#dbeafe\", align: \"center\" });\nfreezeRow(true);\nlog(\"Aba criada: \" + nome + \" com \" + vals.length + \" linha(s).\");"
            },
            {
                id: "pl-seq-bordas",
                title: "Numeração Sequencial + Borda ABNT",
                targetTool: "Planilha Pro",
                desc: "Preenche a coluna A com ID sequencial (1, 2, 3...) e aplica borda dupla no cabeçalho e borda inferior no rodapé.",
                code: "var b = getUsedBounds();\nif (!b) { toast(\"Planilha vazia.\", \"warn\"); } else {\n  for (var r = 1; r <= b.rMax; r++) { setCell(cellId(r, 0), String(r)); }\n  borderRange(\"A1\", cellId(0, b.cMax), \"double\");\n  borderRange(cellId(b.rMax, 0), cellId(b.rMax, b.cMax), \"bottom\");\n  log(\"Sequência 1..\" + b.rMax + \" e bordas ABNT aplicadas.\");\n}"
            }
        ],
    },
    {
        id: "scripts-modelos-word",
        topicId: "macros_scripts",
        q: "Modelos prontos e testados de Scripts para copiar no Word ABNT",
        summary: "Use estes scripts no botão '⚡ Scripts' do Word ABNT para revisar termos em lote, inserir blocos NBR 6023/MATER ou auditar o tamanho dos parágrafos mantendo a paginação A4 atualizada.",
        steps: [
            "Clique em 'Copiar Script' no modelo que desejar abaixo.",
            "No Word ABNT, clique em '⚡ Scripts' na barra superior e abra a aba '💻 Editor de Scripts'.",
            "Cole o código, clique em '▶ Executar Agora' e confira o resultado (Ctrl+Z desfaz tudo se precisar).",
        ],
        tip: "Você também pode abrir estes mesmos 4 modelos em 1 clique clicando no botão '❓ Ajuda' dentro do próprio Word ABNT.",
        keywords: ["modelos word", "script word", "referencias", "nbr 6023", "auditar paragrafos", "citacao 4cm", "substituir"],
        codeSnippets: [
            {
                id: "wd-substituir",
                title: "Substituir Termo / Sigla em Todo Texto",
                targetTool: "Word ABNT",
                desc: "Troca uma sigla ou termo em todo o documento preservando negrito, itálico e marcações existentes.",
                code: "var qtd = replaceText(\"tcc\", \"Trabalho de Conclusão de Curso\");\nlog(\"Ocorrências substituídas: \" + qtd);"
            },
            {
                id: "wd-referencias",
                title: "Inserir Seção REFERÊNCIAS (NBR 6023)",
                targetTool: "Word ABNT",
                desc: "Adiciona ao final do documento o título REFERÊNCIAS e exemplos estruturados no padrão NBR 6023.",
                code: "appendHeading(\"REFERÊNCIAS\", 1);\nappendParagraph(\"SOBRENOME, Nome. Título da obra: subtítulo. Cidade: Editora, 2025.\");\nappendParagraph(\"AUTOR, Outro. Artigo científico em revista. Revista Acadêmica, v. 10, n. 2, p. 15-30, 2024.\");\nlog(\"Bloco de referências NBR 6023 inserido ao final.\");"
            },
            {
                id: "wd-auditar-ps",
                title: "Auditar Tamanho dos Parágrafos",
                targetTool: "Word ABNT",
                desc: "Analisa todos os parágrafos do texto e informa quantos estão muito curtos (<20 palavras) ou longos demais (>120 palavras).",
                code: "var ps = getParagraphs();\nvar curtos = 0, longos = 0;\nps.forEach(function(p){\n  if (p.tag !== \"P\") return;\n  var words = p.text.split(/\\s+/).filter(Boolean).length;\n  if (words > 0 && words < 20) curtos++;\n  if (words > 120) longos++;\n});\nlog(\"Parágrafos analisados: \" + ps.length + \" | Curtos (<20p): \" + curtos + \" | Longos (>120p): \" + longos);"
            },
            {
                id: "wd-citacao-tsac",
                title: "Inserir Citação 4cm + Análise MATER",
                targetTool: "Word ABNT",
                desc: "Insere uma citação direta longa com recuo de 4 cm (10pt) seguida do parágrafo de sustentação argumentativa.",
                code: "appendQuote(\"A revisão sistemática garante rigor metodológico e transparência na seleção das evidências científicas analisadas no estudo.\", \"SILVA, 2025, p. 42\");\nappendParagraph(\"A partir da perspectiva apresentada pelo autor, observa-se que o rigor metodológico sustenta a validade empírica da investigação.\");\nlog(\"Citação longa (4 cm) + parágrafo de análise inseridos.\");"
            }
        ],
    },
];

function escapeHtml(str: string): string {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function normalizeSearch(str: string): string {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function highlightText(rawText: string, query: string): string {
    const safe = escapeHtml(rawText);
    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 2) return safe;
    const escapedTokens = trimmed
        .split(/\s+/)
        .filter((t) => t.length >= 2)
        .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (escapedTokens.length === 0) return safe;
    const regex = new RegExp(`(${escapedTokens.join("|")})`, "gi");
    return safe.replace(regex, '<mark class="faq-mark">$1</mark>');
}

function renderSlideMockup(slide: FaqSlideStep): string {
    switch (slide.mockupKind) {
        case "header_entrar":
            return `
                <div class="faq-mock-screen">
                    <div class="faq-mock-bar">
                        <span class="faq-mock-brand">EDITOR ALFA · SILA</span>
                        <div class="faq-mock-pills">
                            <span class="faq-mock-chip">CONTATO</span>
                            <span class="faq-mock-focus-btn"><i class="fas fa-user"></i> ENTRAR</span>
                        </div>
                    </div>
                    <div class="faq-mock-body-note">
                        <i class="fas fa-arrow-pointer"></i> Clique no botão <strong>ENTRAR</strong> no canto superior direito ou em <strong>Entrar / Criar Conta</strong> no Painel.
                    </div>
                </div>
            `;
        case "modal_criar_conta":
            return `
                <div class="faq-mock-screen faq-mock-modal">
                    <div class="faq-mock-modal-head">ACESSO GRUPO LETRA ALFA</div>
                    <div class="faq-mock-tabs">
                        <span class="faq-mock-tab">Entrar</span>
                        <span class="faq-mock-tab is-active">Criar Conta</span>
                    </div>
                    <div class="faq-mock-fields">
                        <div class="faq-mock-input is-highlight">NOME COMPLETO: Maria Silva</div>
                        <div class="faq-mock-input is-highlight">E-MAIL: maria@exemplo.com</div>
                        <div class="faq-mock-input">SENHA: •••••••• <i class="fas fa-eye"></i></div>
                    </div>
                </div>
            `;
        case "modal_senha_olho":
            return `
                <div class="faq-mock-screen faq-mock-modal">
                    <div class="faq-mock-modal-head">CONFERÊNCIA DE SENHA &amp; VOUCHER</div>
                    <div class="faq-mock-fields">
                        <div class="faq-mock-input">E-MAIL: aluno@exemplo.com</div>
                        <div class="faq-mock-input is-highlight" style="display:flex; justify-content:space-between; align-items:center;">
                            <span>SENHA: MinhaSenha2026</span>
                            <span class="faq-mock-eye-badge"><i class="fas fa-eye"></i> Conferir</span>
                        </div>
                        <div class="faq-mock-input">VOUCHER (OPCIONAL): ALFA-PRO-2026</div>
                    </div>
                </div>
            `;
        case "painel_voucher":
            return `
                <div class="faq-mock-screen">
                    <div class="faq-mock-voucher-box">
                        <div>
                            <strong><i class="fas fa-key"></i> Já recebeu seu Código (Voucher)?</strong>
                            <div style="font-size:0.72rem; color:#78350f; margin-top:2px;">Cole o código enviado no WhatsApp e libere agora.</div>
                        </div>
                        <div class="faq-mock-voucher-row">
                            <span class="faq-mock-input" style="background:#fff; flex:1;">ALFA-PRO-2026</span>
                            <span class="faq-mock-green-btn">Ativar Código</span>
                        </div>
                    </div>
                </div>
            `;
        case "modal_google":
            return `
                <div class="faq-mock-screen faq-mock-modal">
                    <div class="faq-mock-modal-head">ACESSO RÁPIDO</div>
                    <div class="faq-mock-google-btn"><i class="fab fa-google" style="color:#ea4335;"></i> ENTRAR COM GOOGLE (1 CLIQUE)</div>
                    <div class="faq-mock-divider">ou use E-mail e Senha abaixo</div>
                    <div class="faq-mock-tabs">
                        <span class="faq-mock-tab is-active">Entrar</span>
                        <span class="faq-mock-tab">Criar Conta</span>
                    </div>
                </div>
            `;
        case "whatsapp_suporte":
        default:
            return `
                <div class="faq-mock-screen">
                    <div class="faq-mock-wa-card">
                        <div class="faq-mock-wa-icon"><i class="fab fa-whatsapp"></i></div>
                        <div>
                            <strong>Atendimento Direto · ${escapeHtml(COMMERCIAL_CONFIG.whatsappDisplay)}</strong>
                            <div style="font-size:0.74rem; color:#065f46; margin-top:2px;">Envie seu nome, e-mail e dúvida (ou comprovante PIX) para liberação imediata.</div>
                        </div>
                    </div>
                </div>
            `;
    }
}

export interface FaqRenderState {
    selectedTopic: string;
    searchQuery: string;
    openIds: string[];
    slideIndexMap: Record<string, number>;
    playingItemId: string | null;
    helpfulVotes: Record<string, "yes" | "no">;
}

export interface FaqSilaPreviewState {
    messages: Array<{
        sender: "sila" | "user";
        text: string;
        actions?: Array<{ type: string; label: string }>;
    }>;
    loading: boolean;
}

export const FaqCatalogUI = {
    renderFaqView(state: FaqRenderState, silaState?: FaqSilaPreviewState): string {
        const selectedTopic = state.selectedTopic || "all";
        const query = state.searchQuery || "";
        const normQuery = normalizeSearch(query.trim());

        const filteredItems = FAQ_CATALOG.filter((item) => {
            if (selectedTopic !== "all" && item.topicId !== selectedTopic) {
                return false;
            }
            if (!normQuery) return true;
            const haystack = normalizeSearch(
                [
                    item.q,
                    item.summary,
                    ...item.steps,
                    item.tip || "",
                    ...item.keywords,
                    ...(item.slides ? item.slides.map((s) => `${s.title} ${s.caption} ${s.highlightTarget}`) : []),
                ].join(" ")
            );
            return normQuery.split(/\s+/).every((token) => haystack.includes(token));
        });

        const topicsToRender = FAQ_TOPICS.filter((topic) =>
            filteredItems.some((item) => item.topicId === topic.id)
        );

        const directWaUrl = buildWhatsAppUrl(
            "Olá! Estava consultando o FAQ do Editor Alfa e preciso de ajuda com meu acesso/cadastro."
        );

        return `
            <div class="faq-shell">
                <!-- Cabeçalho + Barra de Busca Instantânea (0 tokens) -->
                <div class="faq-hero">
                    <div class="faq-hero-top">
                        <div>
                            <span class="faq-kicker"><i class="fas fa-book-open"></i> CENTRAL DE AJUDA MINUCIOSA · GRUPO LETRA ALFA</span>
                            <h2>Perguntas Frequentes &amp; Guias em Slides</h2>
                            <p>Respostas detalhadas por tópico em ordem de prioridade. Use a busca instantânea abaixo ou navegue pelos tutoriais interativos em slides.</p>
                        </div>
                        <div class="faq-roadmap-pill">
                            <i class="fas fa-layer-group"></i>
                            <span><strong>${FAQ_TOPICS.length} tópicos</strong> · <strong>${FAQ_CATALOG.length} guias</strong> mapeados</span>
                        </div>
                    </div>

                    <div class="faq-search-bar">
                        <div class="faq-search-input-wrap">
                            <i class="fas fa-magnifying-glass"></i>
                            <input
                                type="search"
                                id="faq-search-input"
                                value="${escapeHtml(query)}"
                                placeholder="Busque por palavra-chave (ex.: cadastro, senha, voucher, PIX, Edithe, ABNT, PDF, nuvem)..."
                                autocomplete="off"
                            >
                            ${query ? `<button type="button" id="faq-clear-search" class="faq-clear-btn" title="Limpar busca"><i class="fas fa-times"></i></button>` : ""}
                        </div>
                        <div class="faq-toolbar-actions">
                            <button type="button" id="faq-expand-all" class="faq-mini-btn"><i class="fas fa-angles-down"></i> Expandir visíveis</button>
                            <button type="button" id="faq-collapse-all" class="faq-mini-btn"><i class="fas fa-angles-up"></i> Recolher tudo</button>
                        </div>
                    </div>

                    <!-- Chips de Tópicos Prioritários -->
                    <div class="faq-topic-pills" role="tablist" aria-label="Filtrar FAQ por tópico">
                        <button type="button" class="faq-topic-pill ${selectedTopic === "all" ? "active" : ""}" data-faq-topic="all">
                            <i class="fas fa-border-all"></i> Todos (${FAQ_CATALOG.length})
                        </button>
                        ${FAQ_TOPICS.map((topic) => {
                            const count = FAQ_CATALOG.filter((i) => i.topicId === topic.id).length;
                            const active = selectedTopic === topic.id;
                            return `
                                <button type="button" class="faq-topic-pill ${active ? "active" : ""}" data-faq-topic="${topic.id}">
                                    <i class="fas ${topic.icon}"></i>
                                    <span>${escapeHtml(topic.shortTitle)}</span>
                                    <span class="faq-pill-count">${count}</span>
                                    ${topic.mediaStatus === "slides_ativos" ? `<span class="faq-pill-live" title="Slides interativos publicados">SLIDES</span>` : ""}
                                </button>
                            `;
                        }).join("")}
                    </div>
                </div>

                <!-- Mapa de Implementação Progressiva (Ordem de Prioridade dos Slides/Vídeos) -->
                <div class="faq-priority-map">
                    <div class="faq-priority-head">
                        <strong><i class="fas fa-list-check" style="color:#d97706;"></i> Mapa de Prioridades — Tutoriais em Slides / Prints / Vídeos</strong>
                        <span>Implementação incremental por tópico</span>
                    </div>
                    <div class="faq-priority-grid">
                        ${FAQ_TOPICS.map((t) => `
                            <button type="button" class="faq-priority-card ${selectedTopic === t.id ? "is-selected" : ""}" data-faq-topic="${t.id}">
                                <div class="faq-priority-top">
                                    <span class="faq-prio-num">#${t.priority}</span>
                                    <span class="faq-prio-badge ${t.mediaStatus === "slides_ativos" ? "is-live" : "is-next"}">${escapeHtml(t.mediaStatusLabel)}</span>
                                </div>
                                <div class="faq-prio-title">${escapeHtml(t.shortTitle)}</div>
                            </button>
                        `).join("")}
                    </div>
                </div>

                ${query ? `
                    <div class="faq-search-status">
                        <span>Exibindo <strong>${filteredItems.length}</strong> resultado(s) para "<strong>${escapeHtml(query)}</strong>"</span>
                        <button type="button" id="faq-ask-sila-from-search" class="faq-sila-inline-btn">
                            <i class="fas fa-robot"></i> Perguntar isso ao Chat SILA (IA)
                        </button>
                    </div>
                ` : ""}

                <!-- Lista Separada por Tópicos -->
                ${topicsToRender.length === 0 ? `
                    <div class="faq-empty-box">
                        <i class="fas fa-circle-question"></i>
                        <h3>Nenhum tópico encontrado para "${escapeHtml(query)}"</h3>
                        <p>Tente outro termo ou envie sua dúvida diretamente para o nosso atendimento com IA no Chat SILA abaixo.</p>
                        <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-top:14px;">
                            <button type="button" id="faq-reset-filters" class="ws-btn-ui dash-btn-navy"><i class="fas fa-rotate-left"></i> Mostrar Todos os Tópicos</button>
                            <button type="button" id="faq-ask-sila-empty" class="ws-btn-ui dash-btn-gold"><i class="fas fa-comments"></i> Enviar Pergunta ao Chat SILA (IA)</button>
                        </div>
                    </div>
                ` : topicsToRender.map((topic) => {
                    const items = filteredItems.filter((i) => i.topicId === topic.id);
                    return `
                        <section class="faq-topic-section" id="faq-topic-${topic.id}">
                            <div class="faq-topic-header">
                                <div class="faq-topic-title-wrap">
                                    <span class="faq-topic-icon"><i class="fas ${topic.icon}"></i></span>
                                    <div>
                                        <h3>${escapeHtml(topic.title)}</h3>
                                        <p>${escapeHtml(topic.description)}</p>
                                    </div>
                                </div>
                                <span class="faq-topic-status ${topic.mediaStatus === "slides_ativos" ? "is-live" : ""}">
                                    <i class="fas ${topic.mediaStatus === "slides_ativos" ? "fa-photo-film" : "fa-clock"}"></i>
                                    ${escapeHtml(topic.mediaStatusLabel)}
                                </span>
                            </div>

                            <div class="dash-faq-list faq-topic-list">
                                ${items.map((item) => this.renderFaqItem(item, state, query)).join("")}
                            </div>
                        </section>
                    `;
                }).join("")}

                <!-- Direcionamento Oficial para Atendimento IA via Chat SILA -->
                <section class="faq-sila-bridge" id="faq-sila-bridge">
                    <div class="faq-sila-bridge-info">
                        <span class="faq-sila-badge"><i class="fas fa-microchip"></i> ATENDIMENTO INTELIGENTE · CHAT SILA (IA)</span>
                        <h3>Não encontrou o que precisava ou está com um caso específico?</h3>
                        <p>Direcione sua dúvida para o <strong>Chat do Agente SILA</strong> (com inteligência artificial treinada nas regras oficiais do Editor Alfa) ou fale diretamente no WhatsApp.</p>
                    </div>
                    ${silaState && silaState.messages.length > 0 ? `
                        <div id="faq-sila-live-thread" class="faq-sila-thread">
                            ${silaState.messages.map((msg) => `
                                <div class="faq-sila-msg ${msg.sender === "user" ? "is-user" : "is-sila"}">
                                    <div class="faq-sila-msg-author">${msg.sender === "user" ? "Você" : "Agente SILA"}</div>
                                    <div>${escapeHtml(msg.text)}</div>
                                    ${msg.actions && msg.actions.length > 0 ? `
                                        <div class="faq-sila-msg-actions">
                                            ${msg.actions.map((act) => `<button type="button" class="sila-chat-action faq-sila-act-chip" data-sila-action="${escapeHtml(act.type)}">${escapeHtml(act.label)}</button>`).join("")}
                                        </div>
                                    ` : ""}
                                </div>
                            `).join("")}
                        </div>
                    ` : ""}
                    <div class="faq-sila-quick-row">
                        <button type="button" class="faq-sila-quick-chip" data-faq-sila-q="Como faço meu cadastro pela primeira vez?">Como faço cadastro?</button>
                        <button type="button" class="faq-sila-quick-chip" data-faq-sila-q="Já paguei ou tenho voucher, como ativo meu acesso?">Como ativo voucher?</button>
                        <button type="button" class="faq-sila-quick-chip" data-faq-sila-q="Qual o valor no PIX em 24h e com desconto nas redes?">Valores PIX 24h</button>
                        <button type="button" class="faq-sila-quick-chip" data-faq-sila-q="Como importar arquivo .docx ou .xlsx para o Word ou Planilha?">Importar .docx / .xlsx</button>
                        <button type="button" class="faq-sila-quick-chip" data-faq-sila-q="Como usar Macros e Scripts seguros na Planilha Pro e Word ABNT?">Macros &amp; Scripts</button>
                    </div>
                    <form id="faq-sila-redirect-form" class="faq-sila-form">
                        <input
                            type="text"
                            id="faq-sila-question-input"
                            value="${escapeHtml(query)}"
                            maxlength="400"
                            placeholder="Ex.: Paguei no PIX mas errei meu e-mail no cadastro, como libero?"
                        >
                        <button type="submit" id="faq-sila-submit-btn" ${silaState?.loading ? "disabled" : ""} class="ws-btn-ui dash-btn-gold" style="height:44px; white-space:nowrap;">
                            <i class="fas fa-paper-plane"></i> ${silaState?.loading ? "Respondendo..." : "Enviar para Chat SILA (IA)"}
                        </button>
                        <a href="${directWaUrl}" target="_blank" rel="noopener noreferrer" class="ws-btn-ui btn-success" style="height:44px; text-decoration:none; white-space:nowrap;">
                            <i class="fab fa-whatsapp"></i> WhatsApp ${escapeHtml(COMMERCIAL_CONFIG.whatsappDisplay)}
                        </a>
                    </form>
                </section>
            </div>
        `;
    },

    renderFaqItem(item: FaqItemSpec, state: FaqRenderState, query: string): string {
        const isOpen = state.openIds.includes(item.id) || Boolean(query.trim().length >= 2);
        const slides = item.slides || [];
        const rawSlideIdx = typeof state.slideIndexMap[item.id] === "number" ? state.slideIndexMap[item.id] : 0;
        const slideIdx = slides.length > 0 ? Math.max(0, Math.min(slides.length - 1, rawSlideIdx)) : 0;
        const activeSlide = slides[slideIdx];
        const isPlaying = state.playingItemId === item.id;
        const vote = state.helpfulVotes[item.id];

        return `
            <div class="dash-faq-item ${isOpen ? "open" : ""}" data-faq-card="${item.id}">
                <button type="button" class="dash-faq-trigger" data-faq-toggle="${item.id}" aria-expanded="${isOpen ? "true" : "false"}">
                    <span class="faq-q-title">
                        ${slides.length > 0 ? `<span class="faq-q-slide-tag"><i class="fas fa-images"></i> ${slides.length} slides</span>` : ""}
                        <span>${highlightText(item.q, query)}</span>
                    </span>
                    <i class="fas fa-chevron-down"></i>
                </button>
                <div class="dash-faq-body">
                    <p class="faq-answer-summary">${highlightText(item.summary, query)}</p>

                    <ol class="faq-steps-list">
                        ${item.steps.map((step) => `<li>${highlightText(step, query)}</li>`).join("")}
                    </ol>

                    ${item.tip ? `
                        <div class="faq-tip-box">
                            <i class="fas fa-lightbulb"></i>
                            <span><strong>Dica prática:</strong> ${highlightText(item.tip, query)}</span>
                        </div>
                    ` : ""}

                    ${activeSlide ? `
                        <div class="faq-slide-player" data-slide-player="${item.id}">
                            <div class="faq-slide-head">
                                <div class="faq-slide-title-group">
                                    <span class="faq-slide-badge"><i class="fas fa-film"></i> ${escapeHtml(activeSlide.videoSlotLabel || `Slide ${slideIdx + 1}/${slides.length}`)}</span>
                                    <strong>${highlightText(activeSlide.title, query)}</strong>
                                </div>
                                <div class="faq-slide-controls">
                                    <button type="button" class="faq-slide-btn ${isPlaying ? "is-playing" : ""}" data-slide-play="${item.id}" title="${isPlaying ? "Pausar apresentação" : "Reproduzir slides automaticamente"}">
                                        <i class="fas ${isPlaying ? "fa-pause" : "fa-play"}"></i> ${isPlaying ? "Pausar" : "Auto-Play"}
                                    </button>
                                    <button type="button" class="faq-slide-btn" data-slide-prev="${item.id}" title="Slide anterior">
                                        <i class="fas fa-chevron-left"></i>
                                    </button>
                                    <span class="faq-slide-counter">${slideIdx + 1} / ${slides.length}</span>
                                    <button type="button" class="faq-slide-btn" data-slide-next="${item.id}" title="Próximo slide">
                                        <i class="fas fa-chevron-right"></i>
                                    </button>
                                </div>
                            </div>

                            ${renderSlideMockup(activeSlide)}

                            <div class="faq-slide-caption">
                                <span class="faq-slide-target"><i class="fas fa-crosshairs"></i> Foco: ${escapeHtml(activeSlide.highlightTarget)}</span>
                                <p>${highlightText(activeSlide.caption, query)}</p>
                            </div>

                            <div class="faq-slide-dots">
                                ${slides.map((s, idx) => `
                                    <button type="button" class="faq-slide-dot ${idx === slideIdx ? "active" : ""}" data-slide-goto="${item.id}:${idx}" title="${escapeHtml(s.title)}">
                                        Passo ${idx + 1}
                                    </button>
                                `).join("")}
                            </div>
                        </div>
                    ` : item.plannedMediaNote ? `
                        <div class="faq-planned-media">
                            <i class="fas fa-photo-film"></i>
                            <span>${escapeHtml(item.plannedMediaNote)}</span>
                        </div>
                    ` : ""}

                    ${item.codeSnippets && item.codeSnippets.length > 0 ? `
                        <div class="faq-snippets-wrap">
                            ${item.codeSnippets.map((snip) => `
                                <div class="faq-snippet-card">
                                    <div class="faq-snippet-head">
                                        <div class="faq-snippet-meta">
                                            <span>${escapeHtml(snip.targetTool)}</span>
                                            <strong>${highlightText(snip.title, query)}</strong>
                                        </div>
                                        <button type="button" class="faq-copy-code-btn" data-faq-copy-code="${escapeHtml(snip.id)}" data-faq-code="${escapeHtml(snip.code)}">
                                            <i class="fas fa-copy"></i> Copiar Script
                                        </button>
                                    </div>
                                    <div class="faq-snippet-desc">${highlightText(snip.desc, query)}</div>
                                    <pre class="faq-snippet-code">${escapeHtml(snip.code)}</pre>
                                </div>
                            `).join("")}
                        </div>
                    ` : ""}

                    <div class="faq-item-footer">
                        ${item.actions && item.actions.length > 0 ? `
                            <div class="faq-action-row">
                                ${item.actions.map((act) => `
                                    <button type="button" class="faq-action-btn" data-faq-action="${act.type}">
                                        <i class="${act.type === "whatsapp" ? "fab" : "fas"} ${act.icon}"></i> ${escapeHtml(act.label)}
                                    </button>
                                `).join("")}
                            </div>
                        ` : "<div></div>"}

                        <div class="faq-helpful-box">
                            <span>Resolveu?</span>
                            <button type="button" class="faq-vote-btn ${vote === "yes" ? "is-yes" : ""}" data-faq-vote="${item.id}:yes">
                                <i class="fas fa-thumbs-up"></i> Sim
                            </button>
                            <button type="button" class="faq-vote-btn ${vote === "no" ? "is-no" : ""}" data-faq-vote="${item.id}:no">
                                <i class="fas fa-comments"></i> Falar com SILA
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    },
};
