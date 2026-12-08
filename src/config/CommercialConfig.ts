export interface SocialMissionSpec {
    id: 'instagram' | 'tiktok' | 'kwai' | 'youtube' | 'facebook' | 'x';
    name: string;
    icon: string;
    hint: string;
    buildPostText: (appUrl: string) => string;
}

export const COMMERCIAL_CONFIG = {
    whatsappNumber: '5553984682663',
    whatsappDisplay: '(53) 98468-2663',
    pixInstructionLabel: 'Solicitada via WhatsApp oficial',
    priceNormalBrl: 120,
    price24hBrl: 99,
    socialBonusDiscountBrl: 20,
    price24hWithSocialBrl: 79,
    priceNormalWithSocialBrl: 100,
    offerDurationMs: 24 * 60 * 60 * 1000,
    offerStorageKey: 'letra_alfa_offer_start_v1',
};

export interface OfferCountdownState {
    isWithin24h: boolean;
    remainingMs: number;
    formattedHms: string;
    activeBasePrice: number;
    activeWithSocialPrice: number;
}

export function getOrInitOfferStartTimestamp(): number {
    const fallback = Date.now();
    try {
        if (typeof localStorage === 'undefined') return fallback;
        const raw = localStorage.getItem(COMMERCIAL_CONFIG.offerStorageKey);
        const parsed = raw ? Number(raw) : NaN;
        if (Number.isFinite(parsed) && parsed > 0 && parsed <= Date.now() + 60_000) {
            return parsed;
        }
        localStorage.setItem(COMMERCIAL_CONFIG.offerStorageKey, String(fallback));
        return fallback;
    } catch {
        return fallback;
    }
}

export function getOfferCountdown(nowMs: number = Date.now()): OfferCountdownState {
    const startedAt = getOrInitOfferStartTimestamp();
    const elapsed = Math.max(0, nowMs - startedAt);
    const remainingMs = Math.max(0, COMMERCIAL_CONFIG.offerDurationMs - elapsed);
    const isWithin24h = remainingMs > 0;

    const totalSec = Math.floor(remainingMs / 1000);
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');

    return {
        isWithin24h,
        remainingMs,
        formattedHms: `${pad(hrs)}:${pad(mins)}:${pad(secs)}`,
        activeBasePrice: isWithin24h ? COMMERCIAL_CONFIG.price24hBrl : COMMERCIAL_CONFIG.priceNormalBrl,
        activeWithSocialPrice: isWithin24h
            ? COMMERCIAL_CONFIG.price24hWithSocialBrl
            : COMMERCIAL_CONFIG.priceNormalWithSocialBrl,
    };
}

export function formatBrl(value: number): string {
    return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

export function buildWhatsAppUrl(message: string): string {
    return `https://wa.me/${COMMERCIAL_CONFIG.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export const DEFAULT_PRODUCTION_APP_URL = 'https://editor.letralfa.com.br';

export function isPrivateAiStudioDevOrigin(rawUrl: string): boolean {
    return /^https?:\/\/ais-dev-/i.test(String(rawUrl || '').trim());
}

export function isAiStudioPreOrigin(rawUrl: string): boolean {
    return /^https?:\/\/ais-pre-/i.test(String(rawUrl || '').trim());
}

export function sanitizePublicAppUrl(rawUrl: string): string {
    const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
    if (!trimmed) return '';
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
        const cleanedPath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
        return `${parsed.protocol}//${parsed.host}${cleanedPath}`;
    } catch {
        return '';
    }
}

export function resolvePublicAppUrl(preferredServerUrl?: string | null): string {
    const fromPreferred = sanitizePublicAppUrl(preferredServerUrl || '');
    const fromWindow =
        typeof window !== 'undefined' && window.location?.origin
            ? sanitizePublicAppUrl(window.location.origin)
            : '';
    const isRealWindowHost = Boolean(
        fromWindow && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::|\/|$)/i.test(fromWindow)
    );

    if (fromPreferred) {
        if (isAiStudioPreOrigin(fromPreferred) && isRealWindowHost && !isAiStudioPreOrigin(fromWindow)) {
            return fromWindow;
        }
        return fromPreferred;
    }
    if (fromWindow) return fromWindow;
    return DEFAULT_PRODUCTION_APP_URL;
}

export function buildPreRegisterInviteMessage(inv: {
    name: string;
    email: string;
    password?: string;
    link: string;
}): string {
    const safeLink = resolvePublicAppUrl(inv.link);
    const passLine = inv.password && inv.password.trim()
        ? `4. Senha: ${inv.password.trim()}`
        : '4. Senha: use a senha cadastrada para sua conta';
    return [
        `Olá ${inv.name}! Já liberei seu acesso no Editor Alfa (Grupo Letra Alfa).`,
        '',
        `1. Acesse: ${safeLink}`,
        '2. Clique no botão ENTRAR',
        `3. E-mail: ${inv.email}`,
        passLine,
        '',
        'Sua conta já está liberada para testar e gerar trabalhos!',
    ].join('\n');
}

export const SOCIAL_MISSIONS: SocialMissionSpec[] = [
    {
        id: 'instagram',
        name: 'Instagram',
        icon: 'fa-brands fa-instagram',
        hint: 'Poste nos Stories, Reels ou Feed marcando o link e tire um print.',
        buildPostText: (appUrl: string) =>
            `Sofrendo com o TCC ou Artigo na ABNT? Conheça o Editor Alfa (Grupo Letra Alfa): ele monta o Sumário, estrutura os capítulos na norma ABNT e exporta pronto em PDF e DOCX. Teste grátis agora: ${appUrl} #TCC #ABNT #Faculdade #EditorAlfa`,
    },
    {
        id: 'tiktok',
        name: 'TikTok',
        icon: 'fa-brands fa-tiktok',
        hint: 'Publique um vídeo curto mostrando a tela ou usando a legenda pronta e envie o link + print.',
        buildPostText: (appUrl: string) =>
            `Como estruturar seu TCC nas normas da ABNT sem dor de cabeça! Use o Editor Alfa do Grupo Letra Alfa: sumário auditado, redação guiada e exportação em PDF/Word. Link para testar: ${appUrl} #tcc #abnt #universidade #estudante`,
    },
    {
        id: 'kwai',
        name: 'Kwai',
        icon: 'fa-solid fa-video',
        hint: 'Poste no Kwai com o texto abaixo, copie o link da postagem e mande o print no WhatsApp.',
        buildPostText: (appUrl: string) =>
            `Dica salva-vidas pra quem está fazendo TCC ou Projeto de Pesquisa! O Editor Alfa já organiza tudo na norma ABNT (capa, sumário, citações e referências). Dá pra testar grátis aqui: ${appUrl} #TCC #Estudos #ABNT`,
    },
    {
        id: 'youtube',
        name: 'YouTube',
        icon: 'fa-brands fa-youtube',
        hint: 'Poste como Short ou vídeo com o link na descrição/comentário fixado e envie o link + print.',
        buildPostText: (appUrl: string) =>
            `Editor Alfa (Grupo Letra Alfa) — Plataforma acadêmica com IA que estrutura seu TCC, Artigo ou Monografia nas normas ABNT NBR 14724 e exporta em PDF/DOCX. Acesse e teste o exemplo gratuito: ${appUrl}`,
    },
    {
        id: 'facebook',
        name: 'Facebook',
        icon: 'fa-brands fa-facebook',
        hint: 'Publique no seu perfil ou em grupos da faculdade e envie o print + link no WhatsApp.',
        buildPostText: (appUrl: string) =>
            `Pessoal da faculdade que está na luta do TCC ou Artigo: descobri o Editor Alfa (SILA Letra Alfa), que gera sumário e formata tudo nas normas da ABNT automaticamente. Tem exemplo grátis pra testar direto no navegador: ${appUrl}`,
    },
    {
        id: 'x',
        name: 'X (Twitter)',
        icon: 'fa-brands fa-x-twitter',
        hint: 'Publique o post no X com o link e envie o print + link do post no WhatsApp.',
        buildPostText: (appUrl: string) =>
            `TCC na ABNT sem sofrimento: o Editor Alfa monta o sumário, guia os capítulos e já entrega formatado em PDF/DOCX. Testei aqui: ${appUrl} #TCC #ABNT`,
    },
];
