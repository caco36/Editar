import { SystemConfig } from "../config/SystemConfig.js";
import {
    buildPreRegisterInviteMessage,
    COMMERCIAL_CONFIG,
    formatBrl,
    isAiStudioPreOrigin,
    isPrivateAiStudioDevOrigin,
    resolvePublicAppUrl,
    sanitizePublicAppUrl,
    SOCIAL_MISSIONS
} from "../config/CommercialConfig.js";
import { AuthClient, type BackupMetaInfo, type BackupMigrationPreview } from "../services/AuthClient.js";
import { CloudProjectsClient } from "../services/CloudProjectsClient.js";
import { ExternalDriveBackupClient } from "../services/ExternalDriveBackupClient.js";
import { GoogleDriveBackupClient, type DriveBackupFileEntry } from "../services/GoogleDriveBackupClient.js";
import { ErrorManagementPanel } from "./ErrorManagementPanel.js";
import { StageAuditPanel } from "./StageAuditPanel.js";
import { AdminCommercialBuilderUI } from "./AdminCommercialBuilderUI.js";

export type SettingsCategoryId = 'comercial' | 'qualidade' | 'sistema' | 'documentacao';
export type SettingsTabId =
    | 'comercial_pre_cadastro'
    | 'comercial_link_publico'
    | 'comercial_contas'
    | 'comercial_vouchers'
    | 'comercial_backups'
    | 'comercial_precos'
    | 'comercial_parcerias'
    | 'checklist'
    | 'caderno'
    | 'erros'
    | 'testes'
    | 'agentes'
    | 'fluxos'
    | 'parametros'
    | 'logs'
    | 'tomo'
    | 'relatorio'
    | 'saude';

interface SettingsCategorySpec {
    id: SettingsCategoryId;
    label: string;
    icon: string;
    accent: string;
    activeBg: string;
    idleBg: string;
    idleBorder: string;
    textLight: string;
}

interface SettingsMenuSpec {
    id: SettingsTabId;
    category: SettingsCategoryId;
    label: string;
    subtitle: string;
    icon: string;
    color: string;
    hasRightTools?: boolean;
}

const SETTINGS_CATEGORIES: SettingsCategorySpec[] = [
    {
        id: 'comercial',
        label: 'Comercial & Assinantes',
        icon: 'fa-users-gear',
        accent: '#3b82f6',
        activeBg: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
        idleBg: 'rgba(59, 130, 246, 0.08)',
        idleBorder: '#334155',
        textLight: '#f8fafc'
    },
    {
        id: 'qualidade',
        label: 'Qualidade & Erros',
        icon: 'fa-clipboard-check',
        accent: '#3b82f6',
        activeBg: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
        idleBg: 'rgba(59, 130, 246, 0.08)',
        idleBorder: '#334155',
        textLight: '#f8fafc'
    },
    {
        id: 'sistema',
        label: 'Sistema & Motor',
        icon: 'fa-sliders',
        accent: '#3b82f6',
        activeBg: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
        idleBg: 'rgba(59, 130, 246, 0.08)',
        idleBorder: '#334155',
        textLight: '#f8fafc'
    },
    {
        id: 'documentacao',
        label: 'Console & Documentação',
        icon: 'fa-book-open',
        accent: '#3b82f6',
        activeBg: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
        idleBg: 'rgba(59, 130, 246, 0.08)',
        idleBorder: '#334155',
        textLight: '#f8fafc'
    }
];

const SETTINGS_MENUS: SettingsMenuSpec[] = [
    {
        id: 'comercial_pre_cadastro',
        category: 'comercial',
        label: '1. Pré-Cadastro & Convite',
        subtitle: 'Cadastre alunos ou convidados e libere acesso imediato sem passar por pagamento',
        icon: 'fa-user-plus',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'comercial_link_publico',
        category: 'comercial',
        label: '2. Link Público Oficial',
        subtitle: 'Gerencie o link de convite para WhatsApp, redes sociais e conversão automática ais-pre-',
        icon: 'fa-globe',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'comercial_contas',
        category: 'comercial',
        label: '3. Contas Cadastradas',
        subtitle: 'Lista completa de usuários, alteração de planos, cotas de IA e bloqueios',
        icon: 'fa-users',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'comercial_vouchers',
        category: 'comercial',
        label: '4. Vouchers de Ativação',
        subtitle: 'Gere códigos promocionais e de cortesia para resgate imediato',
        icon: 'fa-ticket',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'comercial_backups',
        category: 'comercial',
        label: '5. Cofre HD + Google Drive',
        subtitle: 'Backup duplo com verificação SHA-256 e sincronização na pasta oficial',
        icon: 'fa-shield-halved',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'comercial_precos',
        category: 'comercial',
        label: '6. Precificação & Promoções',
        subtitle: 'Valores normais, oferta relâmpago de 24h e dados PIX',
        icon: 'fa-tags',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'comercial_parcerias',
        category: 'comercial',
        label: '7. Bonificações & Parcerias',
        subtitle: 'Missões nas 6 redes sociais, afiliados e questionários',
        icon: 'fa-handshake',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'checklist',
        category: 'qualidade',
        label: 'Checklist de Lançamento',
        subtitle: 'Controle obrigatório por etapas — só avança após validação e relatório verificado',
        icon: 'fa-list-check',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'caderno',
        category: 'qualidade',
        label: 'Caderno de Erros e Correções',
        subtitle: 'Registro colaborativo, tabelas por tipo, desfazer/refazer e histórico 0-token',
        icon: 'fa-bug',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'erros',
        category: 'qualidade',
        label: 'Divergências DIV & Logs',
        subtitle: 'Rastreamento técnico DIV-001/002, evidências e triagem de logs',
        icon: 'fa-clipboard-list',
        color: '#3b82f6',
        hasRightTools: true
    },
    {
        id: 'testes',
        category: 'qualidade',
        label: 'Auditoria por Etapa',
        subtitle: 'Execução determinística (0 API) ou controlada por etapa',
        icon: 'fa-vials',
        color: '#3b82f6',
        hasRightTools: true
    },
    {
        id: 'agentes',
        category: 'sistema',
        label: 'Agentes & RAG',
        subtitle: 'Calibragem de rigor fiscal e profundidade de pesquisa RAG',
        icon: 'fa-robot',
        color: '#3b82f6',
        hasRightTools: true
    },
    {
        id: 'fluxos',
        category: 'sistema',
        label: 'Orquestrador GIC-010',
        subtitle: 'Controle de tentativas e intervalos do fluxo de auto-correção',
        icon: 'fa-diagram-project',
        color: '#3b82f6',
        hasRightTools: true
    },
    {
        id: 'parametros',
        category: 'sistema',
        label: 'Parâmetros MPL & TSAC',
        subtitle: 'Proporções de páginas, blocos TSAC e mancha gráfica ABNT',
        icon: 'fa-ruler-combined',
        color: '#3b82f6',
        hasRightTools: false
    },
    {
        id: 'logs',
        category: 'documentacao',
        label: 'Console & Estatísticas',
        subtitle: 'Histórico em memória do barramento de eventos do sistema',
        icon: 'fa-terminal',
        color: '#3b82f6',
        hasRightTools: true
    },
    {
        id: 'tomo',
        category: 'documentacao',
        label: 'Tomo Definitivo (Livro)',
        subtitle: 'Documentação estrutural completa do ecossistema Alfa',
        icon: 'fa-book',
        color: '#3b82f6',
        hasRightTools: true
    },
    {
        id: 'relatorio',
        category: 'documentacao',
        label: 'Relatório Técnico',
        subtitle: 'Tabelas técnicas de referência e especificações do motor',
        icon: 'fa-table',
        color: '#3b82f6',
        hasRightTools: true
    },
    {
        id: 'saude',
        category: 'documentacao',
        label: 'Rotas & Saúde do Servidor',
        subtitle: 'Verificação direta dos endpoints locais sem consumo de IA',
        icon: 'fa-server',
        color: '#3b82f6',
        hasRightTools: false
    }
];

export class AdminSettings {
    private static activeCategory: SettingsCategoryId = 'comercial';
    private static activeTab: SettingsTabId = 'comercial_pre_cadastro';
    private static refreshInterval: any = null;
    private static logSubscription: Function | null = null;
    private static healthCheckSummary: string | null = null;
    private static checklistState: any = null;
    private static checklistMessage: { kind: 'ok' | 'err'; text: string } | null = null;
    private static adminOverview: {
        dbDriver: string;
        driverNote: string;
        adminEmail: string;
        publicAppUrl?: string;
        backupMeta?: BackupMetaInfo;
        users: any[];
        vouchers: any[];
    } | null = null;
    private static adminOverviewMsg: { kind: 'ok' | 'err'; text: string } | null = null;
    private static driveBackupFiles: DriveBackupFileEntry[] = [];
    private static driveBusy: boolean = false;
    private static pendingRestoreConfirm: {
        sourceLabel: string;
        fileName: string;
        rawBackup: unknown;
        preview: BackupMigrationPreview;
    } | null = null;
    private static pendingDeleteUser: {
        id: string;
        name: string;
        email: string;
    } | null = null;
    private static activeInviteUser: {
        id: string;
        name: string;
        email: string;
        password: string;
        planLabel: string;
        link: string;
    } | null = null;
    private static lastPreRegisteredInvite: {
        name: string;
        email: string;
        password: string;
        planLabel: string;
        link: string;
    } | null = (() => {
        try {
            const raw = sessionStorage.getItem('editor_alfa_last_invite_v1');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    })();

    private static setPersistedLastInvite(inv: {
        name: string;
        email: string;
        password: string;
        planLabel: string;
        link: string;
    } | null) {
        this.lastPreRegisteredInvite = inv;
        try {
            if (inv) sessionStorage.setItem('editor_alfa_last_invite_v1', JSON.stringify(inv));
            else sessionStorage.removeItem('editor_alfa_last_invite_v1');
        } catch {}
    }

    static focusErrorRecord(recordId: string) {
        this.activeCategory = 'qualidade';
        this.activeTab = 'erros';
        ErrorManagementPanel.focusRecord(recordId);
    }

    private static getCategoryForTab(tabId: SettingsTabId): SettingsCategoryId {
        return SETTINGS_MENUS.find(m => m.id === tabId)?.category || 'qualidade';
    }

    private static getMenusForCategory(category: SettingsCategoryId): SettingsMenuSpec[] {
        return SETTINGS_MENUS.filter(m => m.category === category);
    }

    static render(app: any) {
        const container = app?.els?.viewSettings as HTMLElement | null;
        if (!container) return;

        if (this.refreshInterval) clearInterval(this.refreshInterval);
        if (this.logSubscription) {
            SystemConfig.unsubscribe(this.logSubscription);
            this.logSubscription = null;
        }

        // Item 2.3: Bloqueio estrito de abas técnicas/administrativas para contas não-Admin (Alunos e Visitantes)
        if (!AuthClient.isAdmin()) {
            this.adminOverview = null;
            this.adminOverviewMsg = null;
            this.checklistState = null;
            this.renderStudentRestrictedAccountView(app, container);
            return;
        }

        this.activeCategory = this.getCategoryForTab(this.activeTab);
        const activeCatSpec = SETTINGS_CATEGORIES.find(c => c.id === this.activeCategory) || SETTINGS_CATEGORIES[0];
        const activeMenu = SETTINGS_MENUS.find(m => m.id === this.activeTab) || SETTINGS_MENUS[0];
        const showRightTools = Boolean(activeMenu.hasRightTools);

        container.style.padding = '0';
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.style.height = 'calc(100vh - 64px)';
        container.style.background = '#0f172a';
        container.style.color = '#e2e8f0';
        container.style.fontFamily = "'Inter', 'JetBrains Mono', monospace";
        container.style.overflow = 'hidden';

        const gridCols = showRightTools ? '275px 1fr 290px' : '275px 1fr';

        container.innerHTML = `
            <!-- Barra Superior de Abas Horizontais com Cores Semânticas -->
            <div style="background:#020617; border-bottom:2px solid ${activeCatSpec.accent}; padding:12px 20px; display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap; flex-shrink:0;">
                <div style="display:flex; align-items:center; gap:18px; flex-wrap:wrap;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span style="width:34px; height:34px; border-radius:8px; background:${activeCatSpec.idleBg}; border:1px solid ${activeCatSpec.accent}; display:inline-flex; align-items:center; justify-content:center; color:${activeCatSpec.accent};">
                            <i class="fas ${activeCatSpec.icon}"></i>
                        </span>
                        <div>
                            <div style="font-size:0.86rem; font-weight:900; letter-spacing:0.4px; color:#f8fafc;">CONFIGURAÇÕES &amp; CONTROLE DO SISTEMA</div>
                            <div style="font-size:0.7rem; color:#94a3b8;">Área Comercial separada do Motor Técnico · Cores padronizadas por função</div>
                        </div>
                    </div>

                    <div role="tablist" aria-label="Categorias das Configurações" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        ${SETTINGS_CATEGORIES.map(cat => {
                            const isActive = this.activeCategory === cat.id;
                            return `
                                <button
                                    type="button"
                                    class="adm-top-tab ${isActive ? 'active' : ''}"
                                    data-cat="${cat.id}"
                                    style="padding:9px 14px; border-radius:9px; border:1px solid ${isActive ? cat.accent : cat.idleBorder}; background:${isActive ? cat.activeBg : cat.idleBg}; color:${isActive ? '#ffffff' : cat.textLight}; font-size:0.78rem; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:8px; font-family:inherit; box-shadow:${isActive ? `0 4px 14px -2px ${cat.accent}55` : 'none'}; transition:all .15s ease;"
                                >
                                    <span style="width:20px; height:20px; border-radius:6px; background:${isActive ? 'rgba(255,255,255,0.22)' : `${cat.accent}2b`}; display:inline-flex; align-items:center; justify-content:center;">
                                        <i class="fas ${cat.icon}" style="font-size:0.72rem; color:${isActive ? '#ffffff' : cat.accent};"></i>
                                    </span>
                                    <span>${cat.label}</span>
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>

                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <button
                        type="button"
                        id="btn-adm-change-password"
                        style="padding:8px 13px; border-radius:8px; border:1px solid #f59e0b; background:#78350f; color:#fef3c7; font-size:0.75rem; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:7px; font-family:inherit;"
                    >
                        <i class="fas fa-key"></i> Trocar Senha Admin
                    </button>
                    <a
                        id="btn-open-error-registry"
                        href="/erros"
                        target="_blank"
                        rel="noopener noreferrer"
                        style="padding:8px 13px; border-radius:8px; border:1px solid #0ea5e9; background:#0284c7; color:#ffffff; font-size:0.75rem; font-weight:800; text-decoration:none; display:inline-flex; align-items:center; gap:7px;"
                    >
                        <i class="fas fa-arrow-up-right-from-square"></i> Abrir Caderno /erros em Nova Aba
                    </a>
                </div>
            </div>

            <!-- Corpo Principal: Menu Lateral + Área Central + Ferramentas Contextuais -->
            <div style="flex:1; min-height:0; display:grid; grid-template-columns:${gridCols}; overflow:hidden;">
                ${this.renderLeftSidebar()}
                <section style="background:#0f172a; display:flex; flex-direction:column; min-height:0; overflow:hidden;">
                    <div style="padding:14px 22px; border-bottom:1px solid #1e293b; border-left:4px solid ${activeMenu.color}; background:#111c33; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; flex-shrink:0;">
                        <div>
                            <div style="font-size:0.96rem; font-weight:900; color:#f8fafc; display:flex; align-items:center; gap:9px;">
                                <span style="width:26px; height:26px; border-radius:7px; background:${activeMenu.color}24; border:1px solid ${activeMenu.color}; display:inline-flex; align-items:center; justify-content:center;">
                                    <i class="fas ${activeMenu.icon}" style="font-size:0.76rem; color:${activeMenu.color};"></i>
                                </span>
                                <span>${activeMenu.label}</span>
                            </div>
                            <div style="font-size:0.73rem; color:#94a3b8; margin-top:3px;">${activeMenu.subtitle}</div>
                        </div>
                        <span style="padding:4px 10px; border-radius:6px; background:${activeCatSpec.idleBg}; border:1px solid ${activeCatSpec.accent}; color:${activeCatSpec.textLight}; font-size:0.68rem; font-weight:800;">
                            ${activeCatSpec.label}
                        </span>
                    </div>
                    <div style="flex:1; min-height:0; padding:${this.activeTab === 'caderno' ? '14px' : '22px'}; overflow-y:auto;">
                        ${this.getTabContent()}
                    </div>
                </section>
                ${showRightTools ? this.renderRightMenu() : ''}
            </div>
        `;

        this.attachEvents(app);
        this.updateLogs();

        this.logSubscription = () => this.updateLogs();
        SystemConfig.subscribe(this.logSubscription);

        const handshakeMsg = "Handshake Success: Medula Conectada (R=2300)";
        if (SystemConfig.logs.length === 0 || SystemConfig.logs[0].msg !== handshakeMsg) {
            SystemConfig.log('System', 'SUCCESS', handshakeMsg);
        }
    }

    private static renderLeftSidebar(): string {
        const menus = this.getMenusForCategory(this.activeCategory);
        const activeCatSpec = SETTINGS_CATEGORIES.find(c => c.id === this.activeCategory) || SETTINGS_CATEGORIES[0];
        return `
            <aside style="background:#131f35; border-right:1px solid #1e293b; padding:16px 14px; display:flex; flex-direction:column; gap:16px; min-height:0; overflow-y:auto;">
                <div>
                    <div style="font-size:0.68rem; font-weight:800; color:${activeCatSpec.accent}; text-transform:uppercase; letter-spacing:0.9px; margin-bottom:9px; padding:0 6px; display:flex; align-items:center; gap:6px;">
                        <i class="fas ${activeCatSpec.icon}"></i>
                        <span>${activeCatSpec.label}</span>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:7px;">
                        ${menus.map(menu => {
                            const isActive = this.activeTab === menu.id;
                            return `
                                <button
                                    type="button"
                                    class="adm-tab adm-side-item ${isActive ? 'active' : ''}"
                                    data-tab="${menu.id}"
                                    style="text-align:left; width:100%; padding:10px 12px; border-radius:8px; border:1px solid ${isActive ? menu.color : '#24324a'}; border-left:4px solid ${menu.color}; background:${isActive ? `${menu.color}26` : '#0f172a'}; color:${isActive ? '#ffffff' : '#cbd5e1'}; cursor:pointer; display:flex; align-items:center; gap:10px; font-family:inherit; font-size:0.78rem; font-weight:${isActive ? '800' : '700'}; box-shadow:${isActive ? `0 3px 10px -2px ${menu.color}44` : 'none'};"
                                >
                                    <span style="width:24px; height:24px; border-radius:6px; background:${isActive ? menu.color : `${menu.color}22`}; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
                                        <i class="fas ${menu.icon}" style="font-size:0.74rem; color:${isActive ? '#ffffff' : menu.color};"></i>
                                    </span>
                                    <span style="line-height:1.25;">${menu.label}</span>
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>

                <div style="border-top:1px solid #1e293b; padding-top:14px; display:flex; flex-direction:column; flex:1; min-height:140px;">
                    <div style="font-size:0.68rem; font-weight:800; color:#64748b; text-transform:uppercase; letter-spacing:0.9px; margin-bottom:8px; padding:0 4px;">
                        <i class="fas fa-terminal"></i> Eventos Recentes
                    </div>
                    <div id="admin-console-logs" style="flex:1; overflow-y:auto; font-size:0.71rem; display:flex; flex-direction:column; gap:8px;">
                        <div style="text-align:center; opacity:0.6; padding-top:14px;">Sem registros recentes.</div>
                    </div>
                </div>

                <div style="border-top:1px solid #1e293b; padding-top:12px;">
                    <button id="btn-adm-reset" type="button" style="width:100%; padding:10px 12px; background:#991b1b; color:#ffffff; border:1px solid #ef4444; border-radius:8px; cursor:pointer; font-weight:800; font-size:0.74rem; font-family:inherit;">
                        <i class="fas fa-rotate-left"></i> Restaurar Padrão de Sistema
                    </button>
                </div>
            </aside>
        `;
    }

    private static updateLogs() {
        const container = document.getElementById('admin-console-logs');
        if (!container) return;

        if (SystemConfig.logs.length === 0) {
            container.innerHTML = `<div style="text-align:center; opacity:0.55; padding-top:14px;">Sem logs recentes.</div>`;
            return;
        }

        container.innerHTML = '';
        SystemConfig.logs.slice(0, 14).forEach(log => {
            let color = '#3b82f6';
            if (log.status === 'WARN') color = '#f59e0b';
            if (log.status === 'CRITICAL' || log.status === 'ERROR' || log.status === 'INDEFERIDO') color = '#ef4444';
            if (log.status === 'SUCCESS' || log.status === 'DEFERIDO') color = '#10b981';

            const item = document.createElement('div');
            item.style.cssText = `padding:8px 10px; background:#0f172a; border:1px solid #1e293b; border-radius:6px;`;
            item.innerHTML = `
                <div style="color:${color}; font-weight:800; margin-bottom:3px; font-size:0.68rem;">[${log.module}: ${log.status}]</div>
                <div style="color:#cbd5e1; word-break:break-word; line-height:1.35;">${log.msg}</div>
                <div style="font-size:0.62rem; color:#64748b; margin-top:4px;">${log.time}</div>
            `;
            container.appendChild(item);
        });
    }

    private static getTabContent(): string {
        if (this.activeTab === 'comercial_pre_cadastro') {
            return this.renderPreCadastroPageView();
        }
        if (this.activeTab === 'comercial_link_publico') {
            return this.renderLinkPublicoPageView();
        }
        if (this.activeTab === 'comercial_contas') {
            return this.renderContasPageView();
        }
        if (this.activeTab === 'comercial_vouchers') {
            return this.renderVouchersPageView();
        }
        if (this.activeTab === 'comercial_backups') {
            return this.renderBackupsFocusedView();
        }

        if (this.activeTab === 'comercial_precos') {
            return this.renderCommercialPricingView();
        }

        if (this.activeTab === 'comercial_parcerias') {
            return this.renderCommercialPartnershipsView();
        }

        if (this.activeTab === 'checklist') {
            return this.renderLaunchChecklistView();
        }

        if (this.activeTab === 'caderno') {
            return `
                <div style="display:flex; flex-direction:column; height:100%; min-height:540px; gap:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; background:#1e293b; border:1px solid #334155; border-radius:8px; padding:10px 14px;">
                        <div style="font-size:0.76rem; color:#cbd5e1;">
                            Lista interativa separada do código do editor — anote falhas por categoria, defina urgências, desfaça alterações e exporte em Markdown antes de corrigir em lote.
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <a href="/api/error-registry/export?onlyOpen=1" target="_blank" rel="noopener noreferrer" style="padding:7px 12px; background:#059669; border:none; border-radius:6px; color:#ffffff; text-decoration:none; font-size:0.72rem; font-weight:800;">
                                <i class="fas fa-file-arrow-down"></i> Exportar Abertos (.md)
                            </a>
                            <button type="button" id="cfg-reload-erros-frame" style="padding:7px 12px; background:#0284c7; border:none; border-radius:6px; color:#ffffff; cursor:pointer; font-size:0.72rem; font-weight:800; font-family:inherit;">
                                <i class="fas fa-rotate"></i> Recarregar Lista
                            </button>
                        </div>
                    </div>
                    <div style="flex:1; min-height:480px; background:#ffffff; border:1px solid #334155; border-radius:10px; overflow:hidden;">
                        <iframe id="cfg-erros-iframe" title="Caderno de Erros e Correções" src="/erros" style="width:100%; height:100%; min-height:480px; border:none;"></iframe>
                    </div>
                </div>
            `;
        }

        if (this.activeTab === 'erros') {
            return ErrorManagementPanel.renderMainView();
        }

        if (this.activeTab === 'testes') {
            return StageAuditPanel.renderMainView();
        }

        if (this.activeTab === 'agentes') {
            return `
                <h2 style="font-size: 1.2rem; margin-bottom: 22px; color:#f8fafc;">Calibragem Neural</h2>
                <div style="margin-bottom: 26px; background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px;">
                    <label style="display: block; font-size: 0.82rem; font-weight:700; color: #cbd5e1; margin-bottom: 10px;">SENSIBILIDADE DO AGENTE FISCAL (AUDITORIA)</label>
                    <div style="display: flex; align-items: center; gap: 15px;">
                        <input type="range" id="inp-sensitivity" min="0" max="100" value="${SystemConfig.fiscalSensitivity}" style="flex: 1; accent-color: #3b82f6;">
                        <span id="val-sensitivity" style="font-weight: bold; color: #60a5fa;">${SystemConfig.fiscalSensitivity}%</span>
                    </div>
                    <p style="font-size: 0.74rem; color: #94a3b8; margin-top: 8px;">Níveis acima de 90% tornam o auditor extremamente rígido (Rigor Fiscal: ${SystemConfig.rigorFiscal}).</p>
                </div>

                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <label style="display: block; font-size: 0.82rem; font-weight:700; color: #cbd5e1;">SEARCH AGENT: RAG STATUS</label>
                        <div style="display:flex; align-items:center; gap:8px;">
                            <span style="font-size:0.72rem; font-weight:700; color:${SystemConfig.statusRAG ? '#10b981' : '#94a3b8'}">${SystemConfig.statusRAG ? 'ATIVO' : 'INATIVO'}</span>
                            <input type="checkbox" id="chk-rag-status" ${SystemConfig.statusRAG ? 'checked' : ''} style="accent-color:#10b981; width:16px; height:16px; cursor:pointer;">
                        </div>
                    </div>

                    <label style="display: block; font-size: 0.82rem; font-weight:700; color: #cbd5e1; margin-bottom: 8px;">PROFUNDIDADE DO RAG</label>
                    <select id="sel-rag-depth" style="width: 100%; padding: 10px; background: #0f172a; color: white; border: 1px solid #334155; border-radius: 6px; font-family:inherit;">
                        <option value="Superficial" ${SystemConfig.ragDepth === 'Superficial' ? 'selected' : ''}>Superficial (Abstracts Only)</option>
                        <option value="Standard" ${SystemConfig.ragDepth === 'Standard' ? 'selected' : ''}>Padrão (Artigos Completos)</option>
                        <option value="Deep" ${SystemConfig.ragDepth === 'Deep' ? 'selected' : ''}>Profundo (Deep Web Acadêmica)</option>
                    </select>
                </div>
            `;
        }

        if (this.activeTab === 'fluxos') {
            return `
                <h2 style="font-size: 1.2rem; margin-bottom: 20px; color:#f8fafc;">Orquestrador GIC-010</h2>
                <div style="background: rgba(16, 185, 129, 0.1); border: 1px solid #10b981; padding: 16px; border-radius: 8px; margin-bottom: 22px;">
                    <h3 style="color: #34d399; font-size: 0.94rem; margin-bottom: 6px;"><i class="fas fa-sync"></i> Loop de Auto-Correção</h3>
                    <p style="font-size: 0.78rem; color:#cbd5e1;">Parâmetros operacionais de repetição e intervalo entre chamadas armazenados no SystemConfig.</p>
                </div>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:16px;">
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:16px;">
                        <label style="display: block; font-size: 0.78rem; color: #94a3b8; margin-bottom: 8px;">MAX RETRIES (TENTATIVAS)</label>
                        <input type="number" id="inp-retries" value="${SystemConfig.maxRetries}" style="width: 100%; padding: 10px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 6px;">
                    </div>
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:16px;">
                        <label style="display: block; font-size: 0.78rem; color: #94a3b8; margin-bottom: 8px;">INTERVALO ENTRE GERAÇÕES (ms)</label>
                        <input type="number" id="inp-interval" value="${SystemConfig.retryInterval}" style="width: 100%; padding: 10px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 6px;">
                    </div>
                </div>
            `;
        }

        if (this.activeTab === 'parametros') {
            return `
                <h2 style="font-size: 1.2rem; margin-bottom: 20px; color: #f59e0b;">Parâmetros Estruturais (MPL, TSAC &amp; ABNT)</h2>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px;">
                    <div style="background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 18px;">
                        <h3 style="color: #f59e0b; font-size: 0.94rem; margin-bottom: 14px; border-bottom: 1px solid #334155; padding-bottom: 8px;"><i class="fas fa-book"></i> Macroestrutura (MPL)</h3>
                        <div style="margin-bottom: 12px;">
                            <label style="display: block; font-size: 0.76rem; color: #94a3b8; margin-bottom: 4px;">Introdução (I) - %</label>
                            <input type="number" step="0.1" id="inp-mpl-intro" value="${SystemConfig.mplIntroPercent}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                        </div>
                        <div style="margin-bottom: 12px;">
                            <label style="display: block; font-size: 0.76rem; color: #94a3b8; margin-bottom: 4px;">Conclusão (C) - % do restante</label>
                            <input type="number" step="0.1" id="inp-mpl-conc" value="${SystemConfig.mplConclusionPercent}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                        </div>
                        <p style="font-size: 0.7rem; color: #94a3b8;">O Desenvolvimento (D) corresponde ao restante exato do orçamento de páginas textuais.</p>
                    </div>

                    <div style="background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 18px;">
                        <h3 style="color: #f59e0b; font-size: 0.94rem; margin-bottom: 14px; border-bottom: 1px solid #334155; padding-bottom: 8px;"><i class="fas fa-layer-group"></i> Microestrutura (TSAC)</h3>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">[T] Tópico (%)</label>
                                <input type="number" id="inp-tsac-t" value="${SystemConfig.tsacTopicPercent}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">[S] Sustentação (%)</label>
                                <input type="number" id="inp-tsac-s" value="${SystemConfig.tsacSustentationPercent}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">[A] Argumentação (%)</label>
                                <input type="number" id="inp-tsac-a" value="${SystemConfig.tsacArgumentationPercent}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">[C] Conclusão (%)</label>
                                <input type="number" id="inp-tsac-c" value="${SystemConfig.tsacConclusionPercent}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                        </div>
                    </div>

                    <div style="background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 18px;">
                        <h3 style="color: #f59e0b; font-size: 0.94rem; margin-bottom: 14px; border-bottom: 1px solid #334155; padding-bottom: 8px;"><i class="fas fa-ruler-combined"></i> Limites Físicos (Mancha Gráfica)</h3>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">Linhas por Página</label>
                                <input type="number" id="inp-lim-lines" value="${SystemConfig.linesPerPage}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">Caracteres/Página</label>
                                <input type="number" id="inp-lim-chars" value="${SystemConfig.charsPerPage}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                            <div style="grid-column: 1 / 3;">
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">Linhas por Bloco TSAC (1.5 pág)</label>
                                <input type="number" id="inp-lim-tsac-lines" value="${SystemConfig.linesPerTsacBlock}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                        </div>
                    </div>

                    <div style="background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 18px;">
                        <h3 style="color: #f59e0b; font-size: 0.94rem; margin-bottom: 14px; border-bottom: 1px solid #334155; padding-bottom: 8px;"><i class="fas fa-align-left"></i> Parágrafos e Citações</h3>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">Mín. Frases/Parágrafo</label>
                                <input type="number" id="inp-par-min" value="${SystemConfig.minSentencesPerParagraph}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">Máx. Frases/Parágrafo</label>
                                <input type="number" id="inp-par-max" value="${SystemConfig.maxSentencesPerParagraph}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">Máx. Linhas/Cit. Curta</label>
                                <input type="number" id="inp-cit-short" value="${SystemConfig.maxLinesShortCitation}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                            <div>
                                <label style="display: block; font-size: 0.74rem; color: #94a3b8; margin-bottom: 4px;">Máx. Linhas/Cit. Longa</label>
                                <input type="number" id="inp-cit-long" value="${SystemConfig.maxLinesLongCitation}" style="width: 100%; padding: 8px; background: #0f172a; border: 1px solid #334155; color: white; border-radius: 4px;">
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        if (this.activeTab === 'tomo') {
            return `
                <div style="width: 100%; height: 100%; min-height: 500px; background: #ffffff; border-radius: 8px; overflow: hidden;">
                    <iframe src="/docs/tomo_definitivo/00_sumario_mestre.html" style="width: 100%; height: 100%; min-height: 500px; border: none;"></iframe>
                </div>
            `;
        }

        if (this.activeTab === 'relatorio') {
            return `
                <div style="width: 100%; height: 100%; min-height: 500px; background: #ffffff; border-radius: 8px; overflow: hidden;">
                    <iframe src="/docs/tomo_definitivo/relatorio_tecnico.html" style="width: 100%; height: 100%; min-height: 500px; border: none;"></iframe>
                </div>
            `;
        }

        if (this.activeTab === 'saude') {
            return `
                <div style="display:flex; flex-direction:column; gap:16px; max-width:860px;">
                    <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:18px; display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
                        <div>
                            <div style="font-size:0.9rem; font-weight:800; color:#f8fafc;">Verificação Direta do Servidor Local (0 Tokens IA)</div>
                            <div style="font-size:0.76rem; color:#94a3b8; margin-top:3px;">Testa os endpoints de persistência do Caderno de Erros e da Auditoria por Etapa.</div>
                        </div>
                        <button type="button" id="cfg-btn-check-routes" style="padding:9px 14px; background:#2563eb; color:#ffffff; border:none; border-radius:8px; cursor:pointer; font-weight:800; font-size:0.76rem; font-family:inherit;">
                            <i class="fas fa-stethoscope"></i> Verificar Endpoints Locais
                        </button>
                    </div>
                    <div id="cfg-routes-result" style="background:#131f35; border:1px solid #334155; border-radius:10px; padding:16px; font-size:0.78rem; color:#cbd5e1; white-space:pre-line;">
                        ${this.healthCheckSummary || 'Clique em "Verificar Endpoints Locais" para checar /api/error-registry e /api/dev/stage-audit.'}
                    </div>
                </div>
            `;
        }

        return `
            <h2 style="font-size: 1.2rem; margin-bottom: 20px; color: #f59e0b;">Logs e Estatísticas em Sessão</h2>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px;">
                <div style="padding: 16px; background: #1e293b; border:1px solid #334155; border-radius: 8px;">
                    <div style="font-size:0.7rem; color:#94a3b8; text-transform:uppercase;">Total de Eventos</div>
                    <div style="font-size:1.4rem; font-weight:900; color:#f8fafc; margin-top:4px;">${SystemConfig.logs.length}</div>
                </div>
                <div style="padding: 16px; background: #1e293b; border:1px solid #334155; border-radius: 8px;">
                    <div style="font-size:0.7rem; color:#94a3b8; text-transform:uppercase;">Erros Críticos</div>
                    <div style="font-size:1.4rem; font-weight:900; color:#fca5a5; margin-top:4px;">${SystemConfig.logs.filter(l => l.status === 'CRITICAL' || l.status === 'ERROR').length}</div>
                </div>
                <div style="padding: 16px; background: #1e293b; border:1px solid #334155; border-radius: 8px;">
                    <div style="font-size:0.7rem; color:#94a3b8; text-transform:uppercase;">Aprovações</div>
                    <div style="font-size:1.4rem; font-weight:900; color:#6ee7b7; margin-top:4px;">${SystemConfig.logs.filter(l => l.status === 'SUCCESS' || l.status === 'DEFERIDO').length}</div>
                </div>
            </div>
        `;
    }

    private static renderRightMenu(): string {
        return `
            <aside style="background: #131f35; border-left: 1px solid #1e293b; padding: 16px; display: flex; flex-direction: column; overflow-y:auto;">
                <div style="font-size: 0.72rem; font-weight: 800; color: #94a3b8; margin-bottom: 14px; text-transform: uppercase; letter-spacing: 0.9px;">
                    <i class="fas fa-toolbox"></i> Ferramentas da Seção
                </div>
                ${this.getRightTools()}
            </aside>
        `;
    }

    private static getRightTools(): string {
        if (this.activeTab === 'tomo') {
            return `
                <a href="/docs/tomo_definitivo/00_sumario_mestre.html" target="_blank" rel="noopener noreferrer" class="adm-tool-btn" style="display:block; text-decoration:none; text-align:left; padding:11px 12px; background:#6d28d9; color:#ffffff; border:1px solid #8b5cf6; border-radius:7px; margin-bottom:10px; font-family:inherit; font-size:0.76rem; font-weight:800;">
                    <i class="fas fa-external-link-alt" style="margin-right:8px;"></i> Abrir Tomo em Nova Aba
                </a>
            `;
        }
        if (this.activeTab === 'relatorio') {
            return `
                <a href="/docs/tomo_definitivo/relatorio_tecnico.html" target="_blank" rel="noopener noreferrer" class="adm-tool-btn" style="display:block; text-decoration:none; text-align:left; padding:11px 12px; background:#be185d; color:#ffffff; border:1px solid #ec4899; border-radius:7px; margin-bottom:10px; font-family:inherit; font-size:0.76rem; font-weight:800;">
                    <i class="fas fa-external-link-alt" style="margin-right:8px;"></i> Abrir Tabelas em Nova Aba
                </a>
            `;
        }
        if (this.activeTab === 'agentes') {
            return `
                <button id="btn-test-rag" type="button" class="adm-tool-btn" style="text-align: left; padding: 11px 12px; background: #1d4ed8; color: #ffffff; border: 1px solid #3b82f6; border-radius: 7px; margin-bottom: 10px; cursor: pointer; width:100%; font-family:inherit; font-size:0.76rem; font-weight:800;">
                    <i class="fas fa-vial" style="margin-right: 8px;"></i> Validar Configuração RAG
                </button>
                <button id="btn-clear-context" type="button" class="adm-tool-btn" style="text-align: left; padding: 11px 12px; background: #b45309; color: #ffffff; border: 1px solid #f59e0b; border-radius: 7px; margin-bottom: 10px; cursor: pointer; width:100%; font-family:inherit; font-size:0.76rem; font-weight:800;">
                    <i class="fas fa-eraser" style="margin-right: 8px;"></i> Limpar Logs de Sessão
                </button>
            `;
        }
        if (this.activeTab === 'fluxos') {
            return `
                <button id="btn-sim-cycle" type="button" class="adm-tool-btn" style="text-align: left; padding: 11px 12px; background: #047857; color: #ffffff; border: 1px solid #10b981; border-radius: 7px; margin-bottom: 10px; cursor: pointer; width:100%; font-family:inherit; font-size:0.76rem; font-weight:800;">
                    <i class="fas fa-play" style="margin-right: 8px;"></i> Simular Ciclo GIC-010 (Mock)
                </button>
            `;
        }
        if (this.activeTab === 'erros') {
            return ErrorManagementPanel.renderRightTools();
        }
        if (this.activeTab === 'testes') {
            return StageAuditPanel.renderRightTools();
        }
        return `
            <button id="btn-export-csv" type="button" class="adm-tool-btn" style="text-align: left; padding: 11px 12px; background: #047857; color: #ffffff; border: 1px solid #10b981; border-radius: 7px; margin-bottom: 10px; cursor: pointer; width:100%; font-family:inherit; font-size:0.76rem; font-weight:800;">
                <i class="fas fa-file-csv" style="margin-right: 8px;"></i> Baixar Logs (.csv)
            </button>
        `;
    }

    private static attachEvents(app: any) {
        const btnAdmChangePw = document.getElementById('btn-adm-change-password');
        if (btnAdmChangePw) {
            btnAdmChangePw.onclick = () => app.openLoginModal('change_password');
        }

        document.querySelectorAll('.adm-top-tab').forEach(btn => {
            (btn as HTMLElement).onclick = () => {
                const cat = btn.getAttribute('data-cat') as SettingsCategoryId | null;
                if (!cat) return;
                this.activeCategory = cat;
                const firstInCat = this.getMenusForCategory(cat)[0];
                if (firstInCat) this.activeTab = firstInCat.id;
                this.render(app);
            };
        });

        document.querySelectorAll('.adm-tab').forEach(tab => {
            (tab as HTMLElement).onclick = () => {
                const targetTab = tab.getAttribute('data-tab') as SettingsTabId | null;
                if (!targetTab) return;
                this.activeTab = targetTab;
                this.activeCategory = this.getCategoryForTab(targetTab);
                this.render(app);
            };
        });

        const reloadFrameBtn = document.getElementById('cfg-reload-erros-frame');
        if (reloadFrameBtn) {
            reloadFrameBtn.onclick = () => {
                const frame = document.getElementById('cfg-erros-iframe') as HTMLIFrameElement | null;
                if (frame) frame.src = `/erros?t=${Date.now()}`;
            };
        }

        const btnCheckRoutes = document.getElementById('cfg-btn-check-routes');
        if (btnCheckRoutes) {
            btnCheckRoutes.onclick = async () => {
                const out: string[] = [];
                try {
                    const rErr = await fetch('/api/error-registry');
                    const dErr = await rErr.json().catch(() => ({}));
                    const countErr = Array.isArray(dErr?.registry?.items) ? dErr.registry.items.length : 0;
                    out.push(`GET /api/error-registry -> HTTP ${rErr.status} (${countErr} registros no caderno)`);
                } catch (e: any) {
                    out.push(`GET /api/error-registry -> Falha (${String(e?.message || e)})`);
                }
                try {
                    const rAud = await fetch('/api/dev/stage-audit');
                    out.push(`GET /api/dev/stage-audit -> HTTP ${rAud.status}`);
                } catch (e: any) {
                    out.push(`GET /api/dev/stage-audit -> Falha (${String(e?.message || e)})`);
                }
                this.healthCheckSummary = out.join('\n');
                const box = document.getElementById('cfg-routes-result');
                if (box) box.textContent = this.healthCheckSummary;
            };
        }

        const inpSensitivity = document.getElementById('inp-sensitivity') as HTMLInputElement | null;
        const valSensitivity = document.getElementById('val-sensitivity');
        if (inpSensitivity && valSensitivity) {
            inpSensitivity.oninput = () => {
                SystemConfig.fiscalSensitivity = parseInt(inpSensitivity.value);
                valSensitivity.innerText = `${SystemConfig.fiscalSensitivity}%`;
                SystemConfig.log('System', 'INFO', `Rigor Fiscal ajustado: ${SystemConfig.rigorFiscal}`);
            };
        }

        const chkRag = document.getElementById('chk-rag-status') as HTMLInputElement | null;
        if (chkRag) {
            chkRag.onchange = () => {
                SystemConfig.statusRAG = chkRag.checked;
                SystemConfig.log('System', 'WARN', `Status RAG alterado para: ${SystemConfig.statusRAG ? 'ATIVO' : 'INATIVO'}`);
                this.render(app);
            };
        }

        const selRag = document.getElementById('sel-rag-depth') as HTMLSelectElement | null;
        if (selRag) {
            selRag.onchange = () => {
                SystemConfig.ragDepth = selRag.value;
                SystemConfig.log('System', 'INFO', `Profundidade RAG: ${SystemConfig.ragDepth}`);
            };
        }

        const inpRetries = document.getElementById('inp-retries') as HTMLInputElement | null;
        if (inpRetries) inpRetries.oninput = () => { SystemConfig.maxRetries = parseInt(inpRetries.value) || 1; };

        const inpInterval = document.getElementById('inp-interval') as HTMLInputElement | null;
        if (inpInterval) inpInterval.oninput = () => { SystemConfig.retryInterval = parseInt(inpInterval.value) || 0; };

        const bindInput = (id: string, key: keyof typeof SystemConfig, isFloat: boolean = false) => {
            const el = document.getElementById(id) as HTMLInputElement | null;
            if (el) {
                el.oninput = () => {
                    const val = isFloat ? parseFloat(el.value) : parseInt(el.value);
                    if (!isNaN(val)) {
                        (SystemConfig as any)[key] = val;
                        SystemConfig.log('System', 'INFO', `Parâmetro [${key}] atualizado para ${val}`);
                    }
                };
            }
        };

        bindInput('inp-mpl-intro', 'mplIntroPercent', true);
        bindInput('inp-mpl-conc', 'mplConclusionPercent', true);
        bindInput('inp-tsac-t', 'tsacTopicPercent');
        bindInput('inp-tsac-s', 'tsacSustentationPercent');
        bindInput('inp-tsac-a', 'tsacArgumentationPercent');
        bindInput('inp-tsac-c', 'tsacConclusionPercent');
        bindInput('inp-lim-lines', 'linesPerPage');
        bindInput('inp-lim-chars', 'charsPerPage');
        bindInput('inp-lim-tsac-lines', 'linesPerTsacBlock');
        bindInput('inp-par-min', 'minSentencesPerParagraph');
        bindInput('inp-par-max', 'maxSentencesPerParagraph');
        bindInput('inp-cit-short', 'maxLinesShortCitation');
        bindInput('inp-cit-long', 'maxLinesLongCitation');

        const btnTestRag = document.getElementById('btn-test-rag');
        if (btnTestRag) {
            btnTestRag.onclick = () => {
                if (!SystemConfig.statusRAG) {
                    SystemConfig.log('System', 'ERROR', 'RAG está INATIVO. Habilite antes de validar.');
                    return;
                }
                SystemConfig.log('SearchAgent', 'SUCCESS', `Configuração RAG validada (Profundidade: ${SystemConfig.ragDepth}).`);
            };
        }

        const btnClearCtx = document.getElementById('btn-clear-context');
        if (btnClearCtx) {
            btnClearCtx.onclick = () => {
                SystemConfig.logs = [];
                SystemConfig.log('System', 'INFO', 'Logs de sessão limpos.');
                this.render(app);
            };
        }

        const btnSimCycle = document.getElementById('btn-sim-cycle');
        if (btnSimCycle) {
            btnSimCycle.onclick = () => {
                SystemConfig.log('Orchestrator', 'INFO', 'Simulação local GIC-010 (0 tokens IA) registrada.');
            };
        }

        const btnExportCsv = document.getElementById('btn-export-csv');
        if (btnExportCsv) {
            btnExportCsv.onclick = () => {
                const lines = ['modulo;status;hora;mensagem'];
                SystemConfig.logs.forEach(l => {
                    lines.push(`${l.module};${l.status};${l.time};"${String(l.msg).replace(/"/g, '""')}"`);
                });
                const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'editor_alfa_logs.csv';
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
            };
        }

        const btnReset = document.getElementById('btn-adm-reset');
        if (btnReset) {
            btnReset.onclick = () => {
                SystemConfig.fiscalSensitivity = 80;
                SystemConfig.ragDepth = 'Standard';
                SystemConfig.maxRetries = 3;
                SystemConfig.statusRAG = true;
                SystemConfig.logs = [];
                SystemConfig.log('System', 'WARN', 'Configurações restauradas ao padrão de sistema.');
                this.render(app);
            };
        }

        if (this.activeTab === 'checklist') {
            this.attachChecklistEvents(app);
        } else if (this.activeTab === 'comercial_precos') {
            AdminCommercialBuilderUI.attachEvents(() => this.render(app), 'pricing');
        } else if (this.activeTab === 'comercial_parcerias') {
            AdminCommercialBuilderUI.attachEvents(() => this.render(app), 'partners');
        } else if (this.activeTab.startsWith('comercial_')) {
            this.attachSubscribersEvents(app);
        } else if (this.activeTab === 'erros') {
            ErrorManagementPanel.attachEvents(() => this.render(app), {
                onOpenDiv002Conference: () => {
                    if (typeof app?.loadPreservedDiv002V6Batch === 'function') {
                        app.loadPreservedDiv002V6Batch();
                    }
                }
            });
        } else if (this.activeTab === 'testes') {
            StageAuditPanel.attachEvents(app, () => this.render(app));
        }
    }

    private static escapeHtmlSafe(val: unknown): string {
        return String(val ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    private static renderLaunchChecklistView(): string {
        const data = this.checklistState;
        if (!data) {
            return `
                <div id="cfg-checklist-root" style="padding:24px; background:#1e293b; border:1px solid #334155; border-radius:10px; text-align:center; color:#cbd5e1; font-size:0.84rem;">
                    Carregando Checklist Mestre de Lançamento...
                </div>
            `;
        }

        const summary = data.summary || { totalStages: 3, validatedStages: 0, totalItems: 0, doneItems: 0 };
        const feedbackHtml = this.checklistMessage
            ? `<div style="margin-bottom:14px; padding:10px 14px; border-radius:8px; border:1px solid ${this.checklistMessage.kind === 'err' ? '#ef4444' : '#10b981'}; background:${this.checklistMessage.kind === 'err' ? 'rgba(239,68,68,0.14)' : 'rgba(16,185,129,0.14)'}; color:#f8fafc; font-size:0.78rem; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <span>${this.escapeHtmlSafe(this.checklistMessage.text)}</span>
                    <button type="button" id="chk-close-msg" style="background:transparent; border:none; color:#cbd5e1; cursor:pointer; font-family:inherit; font-size:0.74rem;">Fechar</button>
               </div>`
            : '';

        const stagesHtml = (data.stages || []).map((st: any) => {
            const isLocked = !st.unlocked;
            const isValidated = st.status === 'validada';
            const badgeColor = isValidated ? '#10b981' : isLocked ? '#64748b' : '#f59e0b';
            const badgeText = isValidated ? 'VALIDADA COM RELATÓRIO' : isLocked ? 'BLOQUEADA' : 'EM EXECUÇÃO';
            const allDone = (st.items || []).every((i: any) => i.status === 'concluido');

            const itemsHtml = (st.items || []).map((it: any) => {
                const isDone = it.status === 'concluido';
                return `
                    <div style="background:#0f172a; border:1px solid ${isDone ? '#065f46' : '#1e293b'}; border-radius:8px; padding:12px 14px; display:flex; flex-direction:column; gap:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
                            <div style="flex:1; min-width:240px;">
                                <div style="font-size:0.84rem; font-weight:800; color:${isDone ? '#6ee7b7' : '#f8fafc'};">
                                    ${this.escapeHtmlSafe(it.code)} · ${this.escapeHtmlSafe(it.title)}
                                </div>
                                <div style="font-size:0.74rem; color:#94a3b8; margin-top:3px; line-height:1.45;">
                                    ${this.escapeHtmlSafe(it.description)}
                                </div>
                            </div>
                            <select class="chk-item-status" data-item-id="${this.escapeHtmlSafe(it.id)}" ${isLocked ? 'disabled' : ''} style="padding:6px 10px; background:#1e293b; border:1px solid #334155; color:#f8fafc; border-radius:6px; font-family:inherit; font-size:0.74rem; font-weight:700;">
                                <option value="pendente" ${it.status === 'pendente' ? 'selected' : ''}>Pendente</option>
                                <option value="em_andamento" ${it.status === 'em_andamento' ? 'selected' : ''}>Em andamento</option>
                                <option value="concluido" ${it.status === 'concluido' ? 'selected' : ''}>Concluído</option>
                            </select>
                        </div>
                        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                            <input type="text" class="chk-item-note" data-item-id="${this.escapeHtmlSafe(it.id)}" ${isLocked ? 'disabled' : ''} value="${this.escapeHtmlSafe(it.evidenceNote || '')}" placeholder="Evidência / teste verificado para este item..." style="flex:1; min-width:220px; padding:6px 10px; background:#131f35; border:1px solid #334155; color:#e2e8f0; border-radius:6px; font-family:inherit; font-size:0.73rem;">
                            <button type="button" class="chk-save-note-btn" data-item-id="${this.escapeHtmlSafe(it.id)}" ${isLocked ? 'disabled' : ''} style="padding:7px 12px; background:#0284c7; border:none; color:#ffffff; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.72rem; font-weight:800;">Salvar nota</button>
                        </div>
                    </div>
                `;
            }).join('');

            return `
                <div style="background:#1e293b; border:1px solid ${isValidated ? '#059669' : isLocked ? '#334155' : '#3b82f6'}; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:14px; opacity:${isLocked ? '0.68' : '1'};">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; border-bottom:1px solid #334155; padding-bottom:12px;">
                        <div>
                            <div style="font-size:0.95rem; font-weight:900; color:#f8fafc;">${this.escapeHtmlSafe(st.title)}</div>
                            <div style="font-size:0.75rem; color:#94a3b8; margin-top:3px;">${this.escapeHtmlSafe(st.objective)}</div>
                        </div>
                        <span style="padding:4px 10px; border-radius:6px; border:1px solid ${badgeColor}; color:${badgeColor}; font-size:0.68rem; font-weight:900; white-space:nowrap;">${badgeText}</span>
                    </div>

                    <div style="display:flex; flex-direction:column; gap:8px;">
                        ${itemsHtml}
                    </div>

                    <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:12px 14px; display:flex; flex-direction:column; gap:8px;">
                        <div style="font-size:0.74rem; font-weight:800; color:#cbd5e1;">Relatório Verificado da Etapa</div>
                        <textarea class="chk-stage-report" data-stage-id="${this.escapeHtmlSafe(st.id)}" rows="2" ${isLocked ? 'disabled' : ''} placeholder="Registre os testes aprovados e evidências verificadas antes de liberar a próxima etapa..." style="width:100%; padding:8px 10px; background:#131f35; border:1px solid #334155; color:#f8fafc; border-radius:6px; font-family:inherit; font-size:0.74rem;">${this.escapeHtmlSafe(st.verificationReport || '')}</textarea>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                            <span style="font-size:0.7rem; color:#94a3b8;">
                                ${st.verifiedAt ? `Validada em: ${this.escapeHtmlSafe(new Date(st.verifiedAt).toLocaleString('pt-BR'))}` : (isLocked ? 'Aguardando validação da etapa anterior.' : (allDone ? 'Todos os itens concluídos. Pronto para validar com relatório.' : 'Conclua todos os itens para habilitar validação.'))}
                            </span>
                            <div style="display:flex; gap:8px;">
                                ${isValidated
                                    ? `<button type="button" class="chk-reopen-stage-btn" data-stage-id="${this.escapeHtmlSafe(st.id)}" style="padding:7px 13px; background:#b45309; border:1px solid #f59e0b; color:#ffffff; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.73rem; font-weight:800;">Reabrir Etapa</button>`
                                    : `<button type="button" class="chk-validate-stage-btn" data-stage-id="${this.escapeHtmlSafe(st.id)}" ${isLocked ? 'disabled' : ''} style="padding:7px 14px; background:${allDone && !isLocked ? '#059669' : '#334155'}; border:none; color:#ffffff; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.73rem; font-weight:800;">Validar e Liberar Próxima Etapa</button>`
                                }
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div id="cfg-checklist-root" style="display:flex; flex-direction:column; gap:16px; max-width:1040px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; background:#1e293b; border:1px solid #334155; border-radius:10px; padding:14px 18px;">
                    <div style="display:flex; gap:18px; flex-wrap:wrap; font-size:0.78rem; color:#cbd5e1;">
                        <span><strong>Etapas Validadas:</strong> ${summary.validatedStages}/${summary.totalStages}</span>
                        <span><strong>Itens Concluídos:</strong> ${summary.doneItems}/${summary.totalItems}</span>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="chk-btn-undo" ${!data.canUndo ? 'disabled' : ''} style="padding:7px 13px; background:${data.canUndo ? '#b45309' : '#1e293b'}; border:1px solid ${data.canUndo ? '#f59e0b' : '#334155'}; color:${data.canUndo ? '#ffffff' : '#64748b'}; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.73rem; font-weight:800;">
                            <i class="fas fa-rotate-left"></i> Desfazer ${data.lastUndoLabel ? `(${this.escapeHtmlSafe(data.lastUndoLabel)})` : ''}
                        </button>
                        <button type="button" id="chk-btn-refresh" style="padding:7px 13px; background:#0284c7; border:none; color:#ffffff; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.73rem; font-weight:800;">
                            <i class="fas fa-rotate"></i> Atualizar
                        </button>
                    </div>
                </div>
                ${feedbackHtml}
                ${stagesHtml}
            </div>
        `;
    }

    private static attachChecklistEvents(app: any) {
        const loadData = async () => {
            try {
                const res = await AuthClient.authFetch('/api/launch-checklist');
                const json = await res.json();
                if (json?.checklist) {
                    this.checklistState = json.checklist;
                    if (this.activeTab === 'checklist') {
                        this.render(app);
                    }
                }
            } catch (err: any) {
                this.checklistMessage = { kind: 'err', text: `Erro ao carregar checklist: ${String(err?.message || err)}` };
            }
        };

        if (!this.checklistState) {
            void loadData();
            return;
        }

        const closeMsg = document.getElementById('chk-close-msg');
        if (closeMsg) {
            closeMsg.onclick = () => {
                this.checklistMessage = null;
                this.render(app);
            };
        }

        const btnRefresh = document.getElementById('chk-btn-refresh');
        if (btnRefresh) {
            btnRefresh.onclick = () => { void loadData(); };
        }

        const btnUndo = document.getElementById('chk-btn-undo');
        if (btnUndo) {
            btnUndo.onclick = async () => {
                const res = await AuthClient.authFetch('/api/launch-checklist/undo', { method: 'POST' });
                const json = await res.json().catch(() => ({}));
                if (json?.checklist) {
                    this.checklistState = json.checklist;
                    this.checklistMessage = json.undone ? { kind: 'ok', text: `Alteração desfeita: ${json.label || ''}` } : null;
                    this.render(app);
                }
            };
        }

        document.querySelectorAll('.chk-item-status').forEach((el) => {
            (el as HTMLSelectElement).onchange = async () => {
                const itemId = el.getAttribute('data-item-id') || '';
                const status = (el as HTMLSelectElement).value;
                const res = await AuthClient.authFetch(`/api/launch-checklist/items/${encodeURIComponent(itemId)}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status })
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) {
                    this.checklistMessage = { kind: 'err', text: String(json?.error || 'Falha ao atualizar item.') };
                } else if (json?.checklist) {
                    this.checklistState = json.checklist;
                    this.checklistMessage = null;
                }
                this.render(app);
            };
        });

        document.querySelectorAll('.chk-save-note-btn').forEach((btn) => {
            (btn as HTMLElement).onclick = async () => {
                const itemId = btn.getAttribute('data-item-id') || '';
                const input = document.querySelector(`.chk-item-note[data-item-id="${itemId}"]`) as HTMLInputElement | null;
                const evidenceNote = input?.value || '';
                const res = await AuthClient.authFetch(`/api/launch-checklist/items/${encodeURIComponent(itemId)}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ evidenceNote })
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) {
                    this.checklistMessage = { kind: 'err', text: String(json?.error || 'Falha ao salvar nota.') };
                } else if (json?.checklist) {
                    this.checklistState = json.checklist;
                    this.checklistMessage = { kind: 'ok', text: 'Evidência salva no checklist.' };
                }
                this.render(app);
            };
        });

        document.querySelectorAll('.chk-validate-stage-btn').forEach((btn) => {
            (btn as HTMLElement).onclick = async () => {
                const stageId = btn.getAttribute('data-stage-id') || '';
                const ta = document.querySelector(`.chk-stage-report[data-stage-id="${stageId}"]`) as HTMLTextAreaElement | null;
                const verificationReport = ta?.value || '';
                const res = await AuthClient.authFetch(`/api/launch-checklist/stages/${encodeURIComponent(stageId)}/validate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ verificationReport })
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) {
                    this.checklistMessage = { kind: 'err', text: String(json?.error || 'Falha na validação da etapa.') };
                } else if (json?.checklist) {
                    this.checklistState = json.checklist;
                    this.checklistMessage = { kind: 'ok', text: 'Etapa validada com relatório verificado! Próxima etapa liberada.' };
                }
                this.render(app);
            };
        });

        document.querySelectorAll('.chk-reopen-stage-btn').forEach((btn) => {
            (btn as HTMLElement).onclick = async () => {
                const stageId = btn.getAttribute('data-stage-id') || '';
                const res = await AuthClient.authFetch(`/api/launch-checklist/stages/${encodeURIComponent(stageId)}/reopen`, { method: 'POST' });
                const json = await res.json().catch(() => ({}));
                if (json?.checklist) {
                    this.checklistState = json.checklist;
                    this.checklistMessage = { kind: 'ok', text: 'Etapa reaberta para novos ajustes.' };
                    this.render(app);
                }
            };
        });
    }

    private static renderStudentRestrictedAccountView(app: any, container: HTMLElement) {
        const user = AuthClient.getUser();
        const cloudStatus = CloudProjectsClient.getStatus();
        container.style.padding = '28px 20px';
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.style.height = 'calc(100vh - 64px)';
        container.style.background = '#f8fafc';
        container.style.color = '#0f172a';
        container.style.fontFamily = "'Inter', sans-serif";
        container.style.overflowY = 'auto';

        if (!user) {
            container.innerHTML = `
                <div id="student-account-restricted" style="max-width:560px; margin:40px auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:18px; padding:30px; text-align:center; display:flex; flex-direction:column; gap:14px;">
                    <div style="font-size:2rem; color:#0a192f;"><i class="fas fa-lock"></i></div>
                    <h2 style="font-size:1.3rem; font-weight:900;">Área Restrita de Conta e Configurações</h2>
                    <p style="font-size:0.88rem; color:#475569; line-height:1.55;">Entre com sua conta para visualizar seu plano, gerenciar sua cota mensal e sincronizar projetos na nuvem.</p>
                    <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
                        <button type="button" id="stu-open-login" class="ws-btn-ui btn-success">Entrar / Criar Conta</button>
                        <button type="button" id="stu-back-dash" class="ws-btn-ui" style="background:#e2e8f0; color:#0f172a;">Voltar ao Painel</button>
                    </div>
                </div>
            `;
            const btnLogin = document.getElementById('stu-open-login');
            if (btnLogin) btnLogin.onclick = () => app.openLoginModal();
            const btnBack = document.getElementById('stu-back-dash');
            if (btnBack) btnBack.onclick = () => app.switchView('dashboard');
            return;
        }

        container.innerHTML = `
            <div id="student-account-restricted" style="max-width:740px; margin:16px auto; width:100%; display:flex; flex-direction:column; gap:18px;">
                <div style="background:#ffffff; border:1px solid #e2e8f0; border-radius:18px; padding:24px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.72rem; font-weight:800; color:#2563eb; letter-spacing:0.6px;">MINHA CONTA · ASSINATURA &amp; NUVEM</div>
                        <h2 style="font-size:1.35rem; font-weight:900; margin-top:4px;">${this.escapeHtmlSafe(user.name)}</h2>
                        <div style="font-size:0.84rem; color:#475569;">${this.escapeHtmlSafe(user.email)}</div>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="stu-back-dash" class="ws-btn-ui" style="background:#0a192f; color:#fff;">Voltar ao Painel</button>
                        <button type="button" id="stu-logout" class="ws-btn-ui" style="background:#fee2e2; color:#b91c1c;">Sair</button>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:14px;">
                    <div style="background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:18px;">
                        <div style="font-size:0.74rem; color:#64748b; font-weight:700;">PLANO ATUAL</div>
                        <div style="font-size:1.2rem; font-weight:900; color:${user.hasPaidAccess ? '#059669' : '#d97706'}; margin-top:4px;">
                            ${user.hasPaidAccess ? (user.plan === 'vip' ? 'VIP Ativo' : 'Assinante Ativo') : 'Gratuito (Pendente)'}
                        </div>
                    </div>
                    <div style="background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:18px;">
                        <div style="font-size:0.74rem; color:#64748b; font-weight:700;">COTA MENSAL DE IA</div>
                        <div style="font-size:1.2rem; font-weight:900; color:#0f172a; margin-top:4px;">${user.aiCallsUsed} / ${user.monthlyAiQuota}</div>
                        <div style="font-size:0.72rem; color:#64748b;">${user.aiRemaining} restantes neste ciclo</div>
                    </div>
                    <div style="background:#fff; border:1px solid #e2e8f0; border-radius:14px; padding:18px;">
                        <div style="font-size:0.74rem; color:#64748b; font-weight:700;">SINCRONIZAÇÃO NUVEM PWA</div>
                        <div style="font-size:1.05rem; font-weight:800; color:#1d4ed8; margin-top:4px;">
                            ${cloudStatus.hasPendingOfflineSync ? 'Pendente (Offline)' : cloudStatus.lastSyncAt ? 'Sincronizado' : 'Ativa ao editar'}
                        </div>
                    </div>
                </div>

                <div style="background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:20px; display:flex; flex-direction:column; gap:10px;">
                    <strong style="font-size:0.95rem;">Resgatar Código de Ativação (Voucher)</strong>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <input type="text" id="stu-voucher-code" class="ws-input" style="height:42px; flex:1; min-width:200px; text-transform:uppercase;" placeholder="Digite seu código ALFA-...">
                        <button type="button" id="stu-redeem-btn" class="ws-btn-ui btn-success" style="height:42px;">Ativar Plano</button>
                    </div>
                    <div id="stu-voucher-msg" style="display:none; font-size:0.8rem; font-weight:700;"></div>
                </div>

                <div style="background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:20px; display:flex; flex-direction:column; gap:10px;">
                    <strong style="font-size:0.95rem;"><i class="fas fa-key" style="color:#0284c7;"></i> Alterar Minha Senha</strong>
                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px;">
                        <input type="password" id="stu-cur-pass" class="ws-input" style="height:40px;" placeholder="Senha atual (vazio se Google)">
                        <input type="password" id="stu-new-pass" class="ws-input" style="height:40px;" placeholder="Nova senha (mín. 6 caract.)">
                        <input type="password" id="stu-conf-pass" class="ws-input" style="height:40px;" placeholder="Confirmar nova senha">
                    </div>
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <button type="button" id="stu-change-pass-btn" class="ws-btn-ui" style="height:40px; background:#0a192f; color:#fff;">Salvar Nova Senha</button>
                        <div id="stu-change-pass-msg" style="display:none; font-size:0.8rem; font-weight:700;"></div>
                    </div>
                </div>
            </div>
        `;

        const btnBack = document.getElementById('stu-back-dash');
        if (btnBack) btnBack.onclick = () => app.switchView('dashboard');
        const btnOut = document.getElementById('stu-logout');
        if (btnOut) btnOut.onclick = () => app.logoutMockUser();
        const btnRedeem = document.getElementById('stu-redeem-btn');
        if (btnRedeem) {
            btnRedeem.onclick = async () => {
                const inp = document.getElementById('stu-voucher-code') as HTMLInputElement | null;
                const msg = document.getElementById('stu-voucher-msg');
                const code = inp?.value?.trim() || '';
                if (!code) return;
                try {
                    await AuthClient.redeemVoucher(code);
                    this.render(app);
                } catch (err: any) {
                    if (msg) {
                        msg.style.display = 'block';
                        msg.style.color = '#dc2626';
                        msg.innerText = String(err?.message || err);
                    }
                }
            };
        }
        const btnStuChangePw = document.getElementById('stu-change-pass-btn');
        if (btnStuChangePw) {
            btnStuChangePw.onclick = async () => {
                const cur = (document.getElementById('stu-cur-pass') as HTMLInputElement | null)?.value || '';
                const next = (document.getElementById('stu-new-pass') as HTMLInputElement | null)?.value || '';
                const conf = (document.getElementById('stu-conf-pass') as HTMLInputElement | null)?.value || '';
                const msg = document.getElementById('stu-change-pass-msg');
                const showFb = (text: string, isErr: boolean) => {
                    if (!msg) return;
                    msg.style.display = 'block';
                    msg.style.color = isErr ? '#dc2626' : '#059669';
                    msg.innerText = text;
                };
                if (!next || next.length < 6) {
                    showFb('A nova senha deve ter pelo menos 6 caracteres.', true);
                    return;
                }
                if (next !== conf) {
                    showFb('A confirmação da nova senha não confere.', true);
                    return;
                }
                try {
                    await AuthClient.changePassword(cur, next);
                    (document.getElementById('stu-cur-pass') as HTMLInputElement).value = '';
                    (document.getElementById('stu-new-pass') as HTMLInputElement).value = '';
                    (document.getElementById('stu-conf-pass') as HTMLInputElement).value = '';
                    showFb('Senha atualizada com sucesso!', false);
                } catch (err: any) {
                    showFb(String(err?.message || err), true);
                }
            };
        }
    }

    private static renderBackupRestoreModalHtml(): string {
        if (!this.pendingRestoreConfirm) return '';
        const p = this.pendingRestoreConfirm.preview;
        const warnsHtml =
            p.warnings && p.warnings.length > 0
                ? `<ul style="margin:6px 0 0 18px; color:#fcd34d; font-size:0.72rem; line-height:1.4;">${p.warnings
                      .map((w) => `<li>${this.escapeHtmlSafe(w)}</li>`)
                      .join('')}</ul>`
                : '';
        return `
            <div id="adm-backup-confirm-overlay" style="position:fixed; inset:0; background:rgba(2,6,23,0.82); z-index:4500; display:flex; align-items:center; justify-content:center; padding:16px; backdrop-filter:blur(4px);">
                <div style="background:#0f172a; border:2px solid #f59e0b; border-radius:14px; max-width:560px; width:100%; padding:22px; color:#f8fafc; box-shadow:0 24px 60px rgba(0,0,0,0.55);">
                    <div style="font-size:0.95rem; font-weight:900; color:#fcd34d; display:flex; align-items:center; gap:8px;">
                        <i class="fas fa-triangle-exclamation"></i> Confirmar Restauração do Banco de Dados
                    </div>
                    <p style="font-size:0.78rem; color:#cbd5e1; margin-top:8px; line-height:1.5;">
                        Esta ação substituirá os registros atuais do banco pelo arquivo verificado abaixo. Se houver versão antiga, o sistema migrará automaticamente para o esquema <strong>v${p.targetSchemaVersion}</strong> sem corromper o banco.
                    </p>
                    <div style="margin-top:12px; background:#1e293b; border:1px solid #334155; border-radius:10px; padding:12px; font-size:0.75rem; line-height:1.55;">
                        <div><strong>Origem:</strong> ${this.escapeHtmlSafe(this.pendingRestoreConfirm.sourceLabel)} · <code>${this.escapeHtmlSafe(this.pendingRestoreConfirm.fileName)}</code></div>
                        <div><strong>Compatibilidade de Esquema:</strong> v${p.sourceSchemaVersion} &rarr; v${p.targetSchemaVersion} ${p.migrated ? '(Migração automática aplicada)' : '(Padrão atual)'}</div>
                        <div><strong>Integridade:</strong> ${p.checksumVerified ? '<span style="color:#6ee7b7;">Assinatura SHA-256 verificada</span>' : '<span style="color:#fcd34d;">Estrutura validada</span>'}</div>
                        <div><strong>Dados no Backup:</strong> ${p.stats.usersCount} contas · ${p.stats.projectsCount} projetos · ${p.stats.vouchersCount} vouchers · ${p.stats.redemptionsCount} resgates</div>
                        ${warnsHtml}
                    </div>
                    <div style="margin-top:16px; display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">
                        <button type="button" id="adm-confirm-restore-cancel" style="padding:9px 15px; background:#991b1b; border:1px solid #ef4444; color:#ffffff; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.76rem; font-weight:800;">Cancelar</button>
                        <button type="button" id="adm-confirm-restore-exec" style="padding:9px 16px; background:#059669; border:none; color:#ffffff; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.76rem; font-weight:900;">Confirmar Restauração Agora</button>
                    </div>
                </div>
            </div>
        `;
    }

    private static renderDualBackupVaultBlock(bMeta: BackupMetaInfo): string {
        const driveConnected = GoogleDriveBackupClient.isConnected();
        const driveEmail = GoogleDriveBackupClient.getConnectedEmail();
        const boundHdFile = ExternalDriveBackupClient.getBoundFileName();

        return `
            <div id="adm-dual-backup-vault" style="background:#1e293b; border:1px solid #334155; border-left:3px solid #3b82f6; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.88rem; font-weight:900; color:#f8fafc;">
                            <i class="fas fa-shield-halved" style="color:#60a5fa; margin-right:6px;"></i> Cofre de Backup Duplo (HD Externo + Google Drive Automático)
                        </div>
                        <div style="font-size:0.73rem; color:#94a3b8; margin-top:2px;">
                            Banco padronizado (<strong>Esquema v${bMeta.schemaVersion}</strong>) com verificação SHA-256 e migração automática anti-corrupção para backups de versões anteriores.
                        </div>
                    </div>
                    <span style="padding:4px 10px; border-radius:6px; background:#0f172a; border:1px solid #334155; font-size:0.7rem; font-weight:800; color:#cbd5e1;">
                        ${this.escapeHtmlSafe(bMeta.formatId)} v${bMeta.schemaVersion}
                    </span>
                </div>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); gap:14px;">
                    <!-- OPÇÃO 1: HD EXTERNO -->
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:16px; display:flex; flex-direction:column; gap:10px;">
                        <div style="font-size:0.82rem; font-weight:800; color:#f8fafc;">
                            <i class="fas fa-hard-drive" style="color:#60a5fa; margin-right:6px;"></i> Opção 1 · HD Externo (Emergência Física)
                        </div>
                        <div style="font-size:0.72rem; color:#94a3b8; line-height:1.45;">
                            Grave o arquivo completo e organizado no seu HD Externo ou restaure com 1 clique mesmo sem internet.
                        </div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" id="adm-ext-save-hd" style="padding:8px 12px; background:#2563eb; border:1px solid #3b82f6; color:#ffffff; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                                <i class="fas fa-floppy-disk"></i> Salvar / Vincular no HD Externo
                            </button>
                            <button type="button" id="adm-ext-download" style="padding:8px 12px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                                <i class="fas fa-download"></i> Baixar Backup (.json)
                            </button>
                            <button type="button" id="adm-ext-restore" style="padding:8px 12px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                                <i class="fas fa-upload"></i> Restaurar do HD Externo
                            </button>
                        </div>
                        <div style="font-size:0.69rem; color:#94a3b8;">
                            ${boundHdFile ? `Arquivo vinculado nesta sessão: <strong style="color:#93c5fd;">${this.escapeHtmlSafe(boundHdFile)}</strong> · ` : ''}
                            Último backup local: ${bMeta.externalLastBackupAt ? this.escapeHtmlSafe(new Date(bMeta.externalLastBackupAt).toLocaleString('pt-BR')) : 'Ainda não realizado'}
                        </div>
                    </div>

                    <!-- OPÇÃO 2: GOOGLE DRIVE AUTOMÁTICO -->
                    <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:16px; display:flex; flex-direction:column; gap:10px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                            <div style="font-size:0.82rem; font-weight:800; color:#f8fafc;">
                                <i class="fab fa-google-drive" style="color:#60a5fa; margin-right:6px;"></i> Opção 2 · Google Drive Automático
                            </div>
                            ${driveConnected
                                ? `<span style="font-size:0.69rem; color:#93c5fd; font-weight:700;">Conectado (${this.escapeHtmlSafe(driveEmail || 'Google')})</span>`
                                : `<span style="font-size:0.69rem; color:#94a3b8; font-weight:600;">Desconectado nesta aba</span>`}
                        </div>

                        ${!driveConnected ? `
                            <button type="button" id="adm-gdrive-connect" class="gsi-material-button" style="display:inline-flex; align-items:center; justify-content:center; gap:10px; height:40px; padding:0 16px; border-radius:6px; border:1px solid #747775; background:#ffffff; color:#1f1f1f; font-family:'Roboto', 'Inter', sans-serif; font-size:0.8rem; font-weight:600; cursor:pointer; width:fit-content;">
                                <svg width="18" height="18" viewBox="0 0 48 48" style="display:block;"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
                                <span>Conectar Google Drive (Criar Pasta)</span>
                            </button>
                        ` : `
                            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                                <button type="button" id="adm-gdrive-save-now" ${this.driveBusy ? 'disabled' : ''} style="padding:8px 12px; background:#2563eb; border:1px solid #3b82f6; color:#ffffff; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                                    <i class="fas fa-cloud-arrow-up"></i> ${this.driveBusy ? 'Salvando...' : 'Salvar Agora no Google Drive'}
                                </button>
                                <button type="button" id="adm-gdrive-list-btn" ${this.driveBusy ? 'disabled' : ''} style="padding:8px 12px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                                    <i class="fas fa-magnifying-glass"></i> Buscar Backups da Pasta
                                </button>
                                <button type="button" id="adm-gdrive-disconnect" style="padding:8px 10px; background:rgba(153,27,27,0.35); border:1px solid #7f1d1d; color:#fecaca; border-radius:6px; cursor:pointer; font-family:inherit; font-size:0.71rem; font-weight:700;">
                                    Desconectar
                                </button>
                            </div>
                        `}

                        <label style="display:flex; align-items:center; gap:8px; font-size:0.74rem; color:#e2e8f0; cursor:pointer;">
                            <input type="checkbox" id="adm-gdrive-auto-toggle" ${bMeta.gdriveAutoEnabled ? 'checked' : ''} style="width:15px; height:15px; accent-color:#3b82f6;">
                            <span>Backup automático no Google Drive após cadastros e alterações</span>
                        </label>

                        ${bMeta.gdriveFolderUrl ? `
                            <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:9px 11px; display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                                <div style="font-size:0.71rem; color:#e2e8f0;">
                                    <strong>Pasta Oficial:</strong> <code>EditorAlfa_Backup_Oficial</code>
                                </div>
                                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                    <a id="adm-gdrive-folder-link" href="${this.escapeHtmlSafe(bMeta.gdriveFolderUrl)}" target="_blank" rel="noopener noreferrer" style="padding:5px 10px; background:#2563eb; color:#ffffff; border-radius:6px; text-decoration:none; font-size:0.71rem; font-weight:700;">
                                        Abrir Pasta no Google Drive
                                    </a>
                                    <button type="button" id="adm-gdrive-copy-link" style="padding:5px 9px; background:#334155; border:1px solid #475569; color:#e2e8f0; border-radius:6px; cursor:pointer; font-size:0.7rem; font-weight:700;">
                                        Copiar Link
                                    </button>
                                </div>
                            </div>
                        ` : `<div style="font-size:0.69rem; color:#94a3b8;">Ao conectar, o sistema cria automaticamente a pasta <code>EditorAlfa_Backup_Oficial</code> no seu Google Drive e exibe o botão com o link dela aqui.</div>`}

                        <div style="font-size:0.69rem; color:#94a3b8;">
                            Último backup no Drive: ${bMeta.gdriveLastBackupAt ? this.escapeHtmlSafe(new Date(bMeta.gdriveLastBackupAt).toLocaleString('pt-BR')) : 'Ainda não realizado'}
                        </div>

                        ${this.driveBackupFiles.length > 0 ? `
                            <div style="border-top:1px solid #334155; padding-top:8px; display:flex; flex-direction:column; gap:6px;">
                                <div style="font-size:0.7rem; font-weight:800; color:#cbd5e1;">Backups encontrados no Google Drive (${this.driveBackupFiles.length}):</div>
                                ${this.driveBackupFiles.slice(0, 6).map((f) => `
                                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; background:#1e293b; border:1px solid #334155; border-radius:6px; padding:6px 10px; font-size:0.71rem;">
                                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${this.escapeHtmlSafe(f.name)}</span>
                                        <button type="button" class="adm-gdrive-restore-btn" data-file-id="${this.escapeHtmlSafe(f.id)}" data-file-name="${this.escapeHtmlSafe(f.name)}" style="padding:4px 9px; background:#2563eb; border:none; color:#fff; border-radius:5px; cursor:pointer; font-size:0.69rem; font-weight:700; flex-shrink:0;">
                                            Restaurar
                                        </button>
                                    </div>
                                `).join('')}
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    }

    private static renderPreCadastroPageView(): string {
        const ov = this.adminOverview;
        const msgHtml = this.adminOverviewMsg
            ? `<div style="margin-bottom:12px; padding:11px 14px; border-radius:8px; border:1px solid ${this.adminOverviewMsg.kind === 'err' ? '#ef4444' : '#10b981'}; background:${this.adminOverviewMsg.kind === 'err' ? 'rgba(239,68,68,0.16)' : 'rgba(16,185,129,0.16)'}; color:#f8fafc; font-size:0.78rem; font-weight:700;">${this.escapeHtmlSafe(this.adminOverviewMsg.text)}</div>`
            : '';

        return `
            <div id="adm-pre-cadastro-root" style="display:flex; flex-direction:column; gap:18px; max-width:980px;">
                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px 20px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.72rem; font-weight:800; color:#93c5fd; letter-spacing:0.4px;">PRÉ-CADASTRO &amp; CONVITE SEM PAGAR</div>
                        <h2 style="font-size:1.15rem; font-weight:900; color:#f8fafc; margin-top:2px;">Cadastrar e Liberar Acesso Imediato</h2>
                        <div style="font-size:0.75rem; color:#94a3b8; margin-top:3px;">Ideal para liberar alunos, familiares ou convidados especiais direto no sistema sem passar pelo gateway.</div>
                    </div>
                    <button type="button" id="adm-sub-refresh" style="padding:8px 14px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                        <i class="fas fa-rotate"></i> Atualizar Dados
                    </button>
                </div>

                ${msgHtml}

                <div style="background:#1e293b; border:1px solid #334155; border-left:3px solid #3b82f6; border-radius:10px; padding:22px;">
                    <div style="display:flex; flex-direction:column; gap:14px;">
                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:14px;">
                            <div>
                                <label style="display:block; font-size:0.72rem; color:#94a3b8; margin-bottom:5px;">Nome Completo</label>
                                <input type="text" id="adm-pre-name" placeholder="Ex: Neusa Maria" style="width:100%; padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit;">
                            </div>
                            <div>
                                <label style="display:block; font-size:0.72rem; color:#94a3b8; margin-bottom:5px;">E-mail de Acesso</label>
                                <input type="email" id="adm-pre-email" placeholder="aluno@gmail.com" style="width:100%; padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit;">
                            </div>
                            <div>
                                <label style="display:block; font-size:0.72rem; color:#94a3b8; margin-bottom:5px;">Senha Provisória (mín. 6)</label>
                                <div style="display:flex; gap:6px;">
                                    <input type="text" id="adm-pre-pass" placeholder="Ex: alfa2026" style="flex:1; padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit;">
                                    <button type="button" id="adm-pre-gen-pass" title="Gerar senha fácil" style="padding:10px 12px; background:#334155; border:1px solid #475569; color:#f8fafc; border-radius:8px; cursor:pointer; font-size:0.72rem; font-weight:700;">Fácil</button>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label style="display:block; font-size:0.72rem; color:#94a3b8; margin-bottom:5px;">Tipo de Liberação de Plano</label>
                            <select id="adm-pre-plan" style="width:100%; padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit;">
                                <option value="subscriber_test">Teste Gratuito / Sem Pagar (300 IA)</option>
                                <option value="subscriber">Assinante Liberado (300 IA)</option>
                                <option value="vip">VIP / Cortesia (1000 IA)</option>
                            </select>
                        </div>

                        <button type="button" id="adm-pre-create-btn" style="padding:11px 18px; background:#2563eb; border:1px solid #3b82f6; color:#ffffff; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.8rem; font-weight:800; width:fit-content;">
                            <i class="fas fa-user-plus"></i> Cadastrar e Liberar Acesso Agora
                        </button>
                    </div>

                    ${(() => {
                        if (!this.lastPreRegisteredInvite) return '';
                        const fallbackLink = resolvePublicAppUrl(ov?.publicAppUrl || AuthClient.getServerStatus()?.publicAppUrl);
                        const activeInvite = {
                            ...this.lastPreRegisteredInvite,
                            link: isAiStudioPreOrigin(this.lastPreRegisteredInvite.link)
                                ? fallbackLink
                                : resolvePublicAppUrl(this.lastPreRegisteredInvite.link || fallbackLink),
                        };
                        const inviteMsg = buildPreRegisterInviteMessage(activeInvite);
                        const isDevLink = isPrivateAiStudioDevOrigin(activeInvite.link);
                        const isPreLink = isAiStudioPreOrigin(activeInvite.link);
                        return `
                        <div style="margin-top:18px; background:#0f172a; border:1px solid #3b82f6; border-radius:10px; padding:16px; display:flex; flex-direction:column; gap:12px;">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap;">
                                <div style="font-size:0.78rem; color:#e2e8f0; line-height:1.55;">
                                    <strong style="color:#93c5fd;">Convite Pronto para ${this.escapeHtmlSafe(activeInvite.name)} (${this.escapeHtmlSafe(activeInvite.planLabel)})</strong><br>
                                    E-mail: <code>${this.escapeHtmlSafe(activeInvite.email)}</code> · Senha: <code>${this.escapeHtmlSafe(activeInvite.password)}</code>
                                </div>
                                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                                    <a id="adm-pre-test-link" target="_blank" rel="noopener noreferrer" href="${this.escapeHtmlSafe(activeInvite.link)}" style="padding:8px 12px; background:#1e293b; border:1px solid #475569; color:#93c5fd; border-radius:7px; text-decoration:none; font-size:0.74rem; font-weight:700;">Testar Link</a>
                                    <button type="button" id="adm-pre-copy-invite" style="padding:8px 14px; background:#2563eb; border:none; color:#ffffff; border-radius:7px; cursor:pointer; font-size:0.75rem; font-weight:700;">Copiar Convite</button>
                                    <a id="adm-pre-wa-invite" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(inviteMsg)}" style="padding:8px 14px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:7px; text-decoration:none; font-size:0.75rem; font-weight:700; display:inline-flex; align-items:center; gap:6px;">Enviar no WhatsApp</a>
                                    <button type="button" id="adm-pre-close-invite" style="padding:8px 12px; background:#334155; border:1px solid #475569; color:#cbd5e1; border-radius:7px; cursor:pointer; font-size:0.72rem; font-weight:700;">Fechar</button>
                                </div>
                            </div>
                            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                                <input type="url" id="adm-pre-invite-link" value="${this.escapeHtmlSafe(activeInvite.link)}" style="flex:1; min-width:240px; padding:8px 10px; background:#1e293b; border:1px solid #334155; color:#f8fafc; border-radius:6px; font-family:inherit; font-size:0.75rem;">
                                <button type="button" id="adm-pre-use-current-link" style="padding:8px 12px; background:#334155; border:1px solid #475569; color:#f8fafc; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Usar Link desta Aba</button>
                            </div>
                            ${isDevLink ? `<div style="font-size:0.71rem; color:#93c5fd;">Link de teste (ais-dev-): abre normalmente no seu navegador logado. Para enviar a terceiros (como Neusa), publique com Deploy (.run.app) ou domínio próprio e cole o link acima.</div>` : isPreLink ? `<div style="font-size:0.71rem; color:#fca5a5;">Atenção: links ais-pre- estão retornando Service Unavailable no AI Studio. Clique em "Usar Link desta Aba" ou informe um link publicado.</div>` : ''}
                        </div>
                        `;
                    })()}
                </div>
            </div>
        `;
    }

    private static renderLinkPublicoPageView(): string {
        const ov = this.adminOverview;
        const effectivePublicUrl = resolvePublicAppUrl(ov?.publicAppUrl || AuthClient.getServerStatus()?.publicAppUrl);
        const isDevOrigin = isPrivateAiStudioDevOrigin(effectivePublicUrl);
        const isPreOrigin = isAiStudioPreOrigin(effectivePublicUrl);
        const msgHtml = this.adminOverviewMsg
            ? `<div style="margin-bottom:12px; padding:11px 14px; border-radius:8px; border:1px solid ${this.adminOverviewMsg.kind === 'err' ? '#ef4444' : '#3b82f6'}; background:${this.adminOverviewMsg.kind === 'err' ? 'rgba(239,68,68,0.14)' : 'rgba(59,130,246,0.14)'}; color:#f8fafc; font-size:0.78rem; font-weight:700;">${this.escapeHtmlSafe(this.adminOverviewMsg.text)}</div>`
            : '';

        return `
            <div id="adm-link-publico-root" style="display:flex; flex-direction:column; gap:18px; max-width:980px;">
                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px 20px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.72rem; font-weight:800; color:#93c5fd; letter-spacing:0.4px;">LINK PÚBLICO OFICIAL</div>
                        <h2 style="font-size:1.15rem; font-weight:900; color:#f8fafc; margin-top:2px;">Gerenciamento de URL para Convites &amp; Redes Sociais</h2>
                        <div style="font-size:0.75rem; color:#94a3b8; margin-top:3px;">Define exatamente qual endereço será inserido nos convites de WhatsApp e mensagens de divulgação.</div>
                    </div>
                    <button type="button" id="adm-sub-refresh" style="padding:8px 14px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                        <i class="fas fa-rotate"></i> Atualizar
                    </button>
                </div>

                ${msgHtml}

                <div style="background:#1e293b; border:1px solid #334155; border-left:3px solid #3b82f6; border-radius:10px; padding:22px; display:flex; flex-direction:column; gap:14px;">
                    <label style="display:block; font-size:0.78rem; font-weight:700; color:#cbd5e1;">URL ATIVA PARA CONVITES &amp; ACESSO</label>
                    <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
                        <input type="url" id="adm-public-url-input" value="${this.escapeHtmlSafe(effectivePublicUrl)}" placeholder="https://seu-app.run.app ou https://editor.letralfa.com.br" style="flex:1; min-width:300px; padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit; font-size:0.82rem;">
                        <button type="button" id="adm-public-url-save" style="padding:10px 16px; background:#2563eb; border:1px solid #3b82f6; color:#ffffff; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.78rem; font-weight:700;">Salvar Link</button>
                        <button type="button" id="adm-public-url-use-current" style="padding:10px 14px; background:#334155; border:1px solid #475569; color:#f8fafc; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.76rem; font-weight:700;">Usar Link desta Aba</button>
                        <button type="button" id="adm-public-url-copy" style="padding:10px 14px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.76rem; font-weight:700;">Copiar Link</button>
                        <a id="adm-public-url-test" target="_blank" rel="noopener noreferrer" href="${this.escapeHtmlSafe(effectivePublicUrl)}" style="padding:10px 14px; background:#1e293b; border:1px solid #475569; color:#93c5fd; border-radius:8px; text-decoration:none; font-size:0.76rem; font-weight:700;">Testar Link</a>
                    </div>
                    <div style="padding:12px 14px; border-radius:8px; background:#0f172a; border:1px solid ${isPreOrigin ? '#7f1d1d' : '#334155'}; font-size:0.75rem; color:${isPreOrigin ? '#fecaca' : '#cbd5e1'}; line-height:1.55;">
                        ${isPreOrigin
                            ? '<strong>Atenção:</strong> o endereço <code>ais-pre-</code> depende do proxy de pré-visualização do AI Studio, que está retornando <em>Service Unavailable</em>. Clique em <strong>Usar Link desta Aba</strong> para testar agora, ou publique o app e salve a URL pública abaixo.'
                            : isDevOrigin
                            ? '<strong>Modo Teste do Administrador:</strong> este endereço <code>ais-dev-</code> abre normalmente para você testar na sua conta. Para enviar convites a clientes externos (sem login Google do projeto), faça <strong>Deploy</strong> no AI Studio (link <code>.run.app</code>) ou publique no seu domínio próprio e cole aqui.'
                            : '<strong>URL Pública Configurada:</strong> este endereço é preservado exatamente como salvo e usado em todos os convites do WhatsApp.'}
                    </div>
                </div>
            </div>
        `;
    }

    private static renderUserDeleteConfirmModalHtml(): string {
        if (!this.pendingDeleteUser) return '';
        const target = this.pendingDeleteUser;
        return `
            <div id="adm-user-delete-overlay" style="position:fixed; inset:0; background:rgba(2,6,23,0.82); z-index:4500; display:flex; align-items:center; justify-content:center; padding:16px; backdrop-filter:blur(4px);">
                <div style="background:#0f172a; border:1px solid #7f1d1d; border-radius:12px; max-width:480px; width:100%; padding:22px; color:#f8fafc; box-shadow:0 24px 60px rgba(0,0,0,0.55);">
                    <div style="font-size:0.95rem; font-weight:900; color:#fecaca; display:flex; align-items:center; gap:8px;">
                        <i class="fas fa-user-xmark"></i> Confirmar Exclusão Definitiva da Conta
                    </div>
                    <p style="font-size:0.78rem; color:#cbd5e1; margin-top:10px; line-height:1.5;">
                        Tem certeza que deseja excluir permanentemente a conta de <strong>${this.escapeHtmlSafe(target.name)}</strong> (<code>${this.escapeHtmlSafe(target.email)}</code>)?
                        Todos os projetos salvos por esta conta também serão removidos e não será possível desfazer.
                    </p>
                    <div style="margin-top:16px; display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">
                        <button type="button" id="adm-confirm-delete-cancel" style="padding:8px 14px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.75rem; font-weight:700;">Cancelar</button>
                        <button type="button" id="adm-confirm-delete-exec" style="padding:8px 16px; background:#991b1b; border:1px solid #dc2626; color:#ffffff; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.75rem; font-weight:800;">Excluir Conta Agora</button>
                    </div>
                </div>
            </div>
        `;
    }

    private static renderUserInviteModalHtml(): string {
        if (!this.activeInviteUser) return '';
        const inv = this.activeInviteUser;
        const msgText = buildPreRegisterInviteMessage(inv);
        const isDevOrigin = isPrivateAiStudioDevOrigin(inv.link);
        const isPreOrigin = isAiStudioPreOrigin(inv.link);
        return `
            <div id="adm-user-invite-overlay" style="position:fixed; inset:0; background:rgba(2,6,23,0.82); z-index:4500; display:flex; align-items:center; justify-content:center; padding:16px; backdrop-filter:blur(4px);">
                <div style="background:#0f172a; border:1px solid #334155; border-left:3px solid #3b82f6; border-radius:12px; max-width:580px; width:100%; padding:22px; color:#f8fafc; box-shadow:0 24px 60px rgba(0,0,0,0.55); display:flex; flex-direction:column; gap:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                        <div>
                            <div style="font-size:0.7rem; font-weight:800; color:#93c5fd;">CONVITE DIRETO · WHATSAPP &amp; LINK DE ACESSO</div>
                            <div style="font-size:1rem; font-weight:900; color:#f8fafc; margin-top:2px;">${this.escapeHtmlSafe(inv.name)}</div>
                            <div style="font-size:0.74rem; color:#94a3b8;">${this.escapeHtmlSafe(inv.email)} · ${this.escapeHtmlSafe(inv.planLabel)}</div>
                        </div>
                        <button type="button" id="adm-invite-modal-close" style="padding:6px 10px; background:#1e293b; border:1px solid #475569; color:#cbd5e1; border-radius:6px; cursor:pointer; font-size:0.74rem; font-weight:700;">Fechar</button>
                    </div>

                    <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:12px; display:flex; flex-direction:column; gap:8px;">
                        <label style="font-size:0.72rem; font-weight:700; color:#cbd5e1;">Link de Acesso Usado no Convite</label>
                        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                            <input type="url" id="adm-invite-link-input" value="${this.escapeHtmlSafe(inv.link)}" style="flex:1; min-width:220px; padding:8px 10px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:6px; font-family:inherit; font-size:0.76rem;">
                            <button type="button" id="adm-invite-use-current" style="padding:8px 10px; background:#334155; border:1px solid #475569; color:#f8fafc; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Usar Link desta Aba</button>
                            <a id="adm-invite-test-link" target="_blank" rel="noopener noreferrer" href="${this.escapeHtmlSafe(inv.link)}" style="padding:8px 10px; background:#0f172a; border:1px solid #475569; color:#93c5fd; border-radius:6px; text-decoration:none; font-size:0.72rem; font-weight:700;">Testar</a>
                        </div>
                        <div id="adm-invite-link-note" style="font-size:0.7rem; color:${isPreOrigin ? '#fca5a5' : '#94a3b8'}; line-height:1.45;">
                            ${isPreOrigin
                                ? 'Atenção: ais-pre- está retornando Service Unavailable. Clique em "Usar Link desta Aba" ou cole a URL publicada.'
                                : isDevOrigin
                                ? 'Modo teste (ais-dev-): funciona para você testar agora. Para terceiros externos, use o link do Deploy (.run.app) ou domínio próprio.'
                                : 'Link público pronto para envio.'}
                        </div>
                    </div>

                    <div style="background:#1e293b; border:1px solid #334155; border-radius:8px; padding:12px; display:flex; flex-direction:column; gap:8px;">
                        <label style="font-size:0.72rem; font-weight:700; color:#cbd5e1;">Definir / Redefinir Senha Provisória (opcional, mín. 6)</label>
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <input type="text" id="adm-invite-new-pass" value="${this.escapeHtmlSafe(inv.password)}" placeholder="Ex: alfa2026 (deixe vazio p/ manter atual)" style="flex:1; min-width:180px; padding:8px 10px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:6px; font-family:inherit; font-size:0.78rem;">
                            <button type="button" id="adm-invite-gen-pass" style="padding:8px 12px; background:#334155; border:1px solid #475569; color:#f8fafc; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Fácil</button>
                            <button type="button" id="adm-invite-save-pass" style="padding:8px 12px; background:#2563eb; border:1px solid #3b82f6; color:#ffffff; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Aplicar Nova Senha</button>
                        </div>
                    </div>

                    <div>
                        <label style="display:block; font-size:0.72rem; font-weight:700; color:#cbd5e1; margin-bottom:6px;">Mensagem Pronta para Enviar:</label>
                        <textarea id="adm-invite-preview-text" readonly rows="7" style="width:100%; padding:10px; background:#1e293b; border:1px solid #334155; color:#e2e8f0; border-radius:8px; font-family:inherit; font-size:0.76rem; line-height:1.45;">${this.escapeHtmlSafe(msgText)}</textarea>
                    </div>

                    <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end;">
                        <button type="button" id="adm-invite-modal-copy" style="padding:9px 15px; background:#2563eb; border:1px solid #3b82f6; color:#ffffff; border-radius:7px; cursor:pointer; font-size:0.76rem; font-weight:700;">
                            <i class="fas fa-copy"></i> Copiar Convite
                        </button>
                        <a id="adm-invite-modal-wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(msgText)}" style="padding:9px 15px; background:#1e293b; border:1px solid #475569; color:#f8fafc; border-radius:7px; text-decoration:none; font-size:0.76rem; font-weight:700; display:inline-flex; align-items:center; gap:6px;">
                            <i class="fab fa-whatsapp"></i> Enviar no WhatsApp
                        </a>
                    </div>
                </div>
            </div>
        `;
    }

    private static renderContasPageView(): string {
        const ov = this.adminOverview;
        if (!ov) {
            return `
                <div id="adm-contas-root" style="padding:24px; background:#1e293b; border:1px solid #334155; border-radius:10px; text-align:center; color:#cbd5e1; font-size:0.84rem;">
                    Carregando contas cadastradas...
                </div>
            `;
        }
        const msgHtml = this.adminOverviewMsg
            ? `<div style="margin-bottom:12px; padding:11px 14px; border-radius:8px; border:1px solid ${this.adminOverviewMsg.kind === 'err' ? '#ef4444' : '#3b82f6'}; background:${this.adminOverviewMsg.kind === 'err' ? 'rgba(239,68,68,0.14)' : 'rgba(59,130,246,0.14)'}; color:#f8fafc; font-size:0.78rem; font-weight:700;">${this.escapeHtmlSafe(this.adminOverviewMsg.text)}</div>`
            : '';

        return `
            <div id="adm-contas-root" style="display:flex; flex-direction:column; gap:18px; max-width:1040px;">
                ${this.renderUserDeleteConfirmModalHtml()}
                ${this.renderUserInviteModalHtml()}
                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px 20px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.72rem; font-weight:800; color:#93c5fd; letter-spacing:0.4px;">CONTAS CADASTRADAS (${(ov.users || []).length})</div>
                        <h2 style="font-size:1.15rem; font-weight:900; color:#f8fafc; margin-top:2px;">Gerenciamento de Assinantes &amp; Permissões</h2>
                        <div style="font-size:0.75rem; color:#94a3b8; margin-top:3px;">Admin principal: ${this.escapeHtmlSafe(ov.adminEmail)}</div>
                    </div>
                    <button type="button" id="adm-sub-refresh" style="padding:8px 14px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                        <i class="fas fa-rotate"></i> Atualizar Contas
                    </button>
                </div>

                ${msgHtml}

                <div style="background:#1e293b; border:1px solid #334155; border-left:3px solid #3b82f6; border-radius:10px; padding:18px; display:flex; flex-direction:column; gap:10px;">
                    ${(ov.users || []).map((u: any) => `
                        <div style="background:#0f172a; border:1px solid #334155; border-radius:8px; padding:14px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                            <div>
                                <div style="font-size:0.86rem; font-weight:800; color:#f8fafc;">${this.escapeHtmlSafe(u.name)} <span style="color:#94a3b8; font-weight:500;">(${this.escapeHtmlSafe(u.email)})</span></div>
                                <div style="font-size:0.74rem; color:#cbd5e1; margin-top:3px;">
                                    Perfil: <strong>${this.escapeHtmlSafe(u.role)}</strong> · Plano: <strong>${this.escapeHtmlSafe(u.plan)}</strong> (${this.escapeHtmlSafe(u.planStatus)}) · Cota IA: <strong>${u.aiCallsUsed}/${u.monthlyAiQuota}</strong>
                                </div>
                            </div>
                            ${u.role !== 'admin' ? `
                                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                    <button type="button" class="adm-usr-action" data-uid="${this.escapeHtmlSafe(u.id)}" data-act="approve_sub" style="padding:7px 12px; background:#2563eb; border:1px solid #3b82f6; color:#ffffff; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Liberar Assinante (300)</button>
                                    <button type="button" class="adm-usr-action" data-uid="${this.escapeHtmlSafe(u.id)}" data-act="approve_vip" style="padding:7px 12px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">VIP (1000)</button>
                                    <button type="button" class="adm-usr-action" data-uid="${this.escapeHtmlSafe(u.id)}" data-act="reset_quota" style="padding:7px 12px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Zerar Uso</button>
                                    <button type="button" class="adm-usr-action" data-uid="${this.escapeHtmlSafe(u.id)}" data-act="invite" style="padding:7px 12px; background:#1e293b; border:1px solid #3b82f6; color:#93c5fd; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;"><i class="fab fa-whatsapp"></i> Convite</button>
                                    <button type="button" class="adm-usr-action" data-uid="${this.escapeHtmlSafe(u.id)}" data-act="suspend" style="padding:7px 12px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Suspender</button>
                                    <button type="button" class="adm-usr-action" data-uid="${this.escapeHtmlSafe(u.id)}" data-act="delete" style="padding:7px 12px; background:rgba(153,27,27,0.35); border:1px solid #7f1d1d; color:#fecaca; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Excluir</button>
                                </div>
                            ` : '<span style="padding:6px 12px; background:rgba(59,130,246,0.14); border:1px solid #3b82f6; border-radius:6px; font-size:0.74rem; color:#93c5fd; font-weight:800;">Administrador Principal</span>'}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    private static renderVouchersPageView(): string {
        const ov = this.adminOverview;
        const msgHtml = this.adminOverviewMsg
            ? `<div style="margin-bottom:12px; padding:11px 14px; border-radius:8px; border:1px solid ${this.adminOverviewMsg.kind === 'err' ? '#ef4444' : '#3b82f6'}; background:${this.adminOverviewMsg.kind === 'err' ? 'rgba(239,68,68,0.14)' : 'rgba(59,130,246,0.14)'}; color:#f8fafc; font-size:0.78rem; font-weight:700;">${this.escapeHtmlSafe(this.adminOverviewMsg.text)}</div>`
            : '';

        return `
            <div id="adm-vouchers-root" style="display:flex; flex-direction:column; gap:18px; max-width:980px;">
                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:16px 20px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div>
                        <div style="font-size:0.72rem; font-weight:800; color:#93c5fd; letter-spacing:0.4px;">VOUCHERS DE ATIVAÇÃO</div>
                        <h2 style="font-size:1.15rem; font-weight:900; color:#f8fafc; margin-top:2px;">Gerador de Códigos Promocionais &amp; Cortesia</h2>
                        <div style="font-size:0.75rem; color:#94a3b8; margin-top:3px;">Crie códigos que os usuários podem digitar ao entrar para ativar planos instantaneamente.</div>
                    </div>
                    <button type="button" id="adm-sub-refresh" style="padding:8px 14px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                        <i class="fas fa-rotate"></i> Atualizar
                    </button>
                </div>

                ${msgHtml}

                <div style="background:#1e293b; border:1px solid #334155; border-left:3px solid #3b82f6; border-radius:10px; padding:22px; display:flex; flex-direction:column; gap:16px;">
                    <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end;">
                        <div style="flex:1; min-width:180px;">
                            <label style="display:block; font-size:0.72rem; color:#94a3b8; margin-bottom:5px;">Código (ou vazio p/ gerar)</label>
                            <input type="text" id="adm-voucher-code" placeholder="Ex: ALFA-VIP-2026" style="width:100%; padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit; text-transform:uppercase;">
                        </div>
                        <div>
                            <label style="display:block; font-size:0.72rem; color:#94a3b8; margin-bottom:5px;">Plano</label>
                            <select id="adm-voucher-plan" style="padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit;">
                                <option value="subscriber">Assinante</option>
                                <option value="vip">VIP</option>
                            </select>
                        </div>
                        <div>
                            <label style="display:block; font-size:0.72rem; color:#94a3b8; margin-bottom:5px;">Cota IA/mês</label>
                            <input type="number" id="adm-voucher-quota" value="300" min="10" style="width:110px; padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit;">
                        </div>
                        <div>
                            <label style="display:block; font-size:0.72rem; color:#94a3b8; margin-bottom:5px;">Usos Máx.</label>
                            <input type="number" id="adm-voucher-uses" value="1" min="1" style="width:90px; padding:10px 12px; background:#0f172a; border:1px solid #334155; color:#f8fafc; border-radius:8px; font-family:inherit;">
                        </div>
                        <button type="button" id="adm-voucher-create" style="padding:11px 18px; background:#2563eb; border:1px solid #3b82f6; color:#ffffff; border-radius:8px; cursor:pointer; font-family:inherit; font-size:0.78rem; font-weight:800;">
                            + Criar Voucher
                        </button>
                    </div>

                    <div style="border-top:1px solid #334155; padding-top:14px; display:flex; flex-direction:column; gap:8px;">
                        <div style="font-size:0.78rem; font-weight:800; color:#cbd5e1;">Vouchers Ativos no Sistema (${(ov?.vouchers || []).length}):</div>
                        ${(!ov?.vouchers || ov.vouchers.length === 0)
                            ? `<div style="font-size:0.75rem; color:#94a3b8;">Nenhum voucher gerado ainda.</div>`
                            : ov.vouchers.map((v: any) => `
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:10px 14px; background:#0f172a; border:1px solid #334155; border-radius:8px; font-size:0.78rem;">
                                    <span><strong>${this.escapeHtmlSafe(v.code)}</strong> · Plano: ${this.escapeHtmlSafe(v.plan)} · ${v.monthlyAiQuota} IA/mês · Usos: ${v.usedCount}/${v.maxUses} · ${v.active ? '<span style="color:#93c5fd; font-weight:700;">Ativo</span>' : '<span style="color:#94a3b8;">Inativo</span>'}</span>
                                    ${v.active ? `<button type="button" class="adm-voucher-deact" data-code="${this.escapeHtmlSafe(v.code)}" style="padding:6px 12px; background:rgba(153,27,27,0.35); border:1px solid #7f1d1d; color:#fecaca; border-radius:6px; cursor:pointer; font-size:0.72rem; font-weight:700;">Desativar</button>` : ''}
                                </div>
                            `).join('')}
                    </div>
                </div>
            </div>
        `;
    }

    private static renderBackupsFocusedView(): string {
        const ov = this.adminOverview;
        if (!ov) {
            return `
                <div id="adm-backups-root" style="padding:24px; background:#1e293b; border:1px solid #334155; border-radius:10px; text-align:center; color:#cbd5e1; font-size:0.84rem;">
                    Carregando Cofre de Backup Duplo (HD Externo + Google Drive)...
                </div>
            `;
        }
        const bMeta: BackupMetaInfo = ov.backupMeta || {
            formatId: 'EDITOR_ALFA_DB_BACKUP',
            schemaVersion: 2,
            gdriveFolderId: '',
            gdriveFolderUrl: '',
            gdriveAutoEnabled: false,
            gdriveLastBackupAt: '',
            externalLastBackupAt: '',
        };
        const msgHtml = this.adminOverviewMsg
            ? `<div style="padding:11px 14px; border-radius:8px; border:1px solid ${this.adminOverviewMsg.kind === 'err' ? '#ef4444' : '#3b82f6'}; background:${this.adminOverviewMsg.kind === 'err' ? 'rgba(239,68,68,0.14)' : 'rgba(59,130,246,0.14)'}; color:#f8fafc; font-size:0.78rem; font-weight:700;">${this.escapeHtmlSafe(this.adminOverviewMsg.text)}</div>`
            : '';

        return `
            <div id="adm-backups-root" style="display:flex; flex-direction:column; gap:16px; max-width:1080px;">
                ${this.renderBackupRestoreModalHtml()}
                <div style="background:#1e293b; border:1px solid #334155; border-radius:10px; padding:14px 18px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div style="font-size:0.78rem; color:#cbd5e1;">
                        <strong>Proteção de Dados:</strong> Esquema padronizado <code>${this.escapeHtmlSafe(bMeta.formatId)} v${bMeta.schemaVersion}</code> · ${(ov.users || []).length} conta(s) registrada(s).
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap;">
                        <button type="button" id="adm-sub-refresh" style="padding:8px 14px; background:#1e293b; border:1px solid #475569; color:#e2e8f0; border-radius:7px; cursor:pointer; font-family:inherit; font-size:0.74rem; font-weight:700;">
                            <i class="fas fa-rotate"></i> Atualizar Status
                        </button>
                    </div>
                </div>
                ${msgHtml}
                ${this.renderDualBackupVaultBlock(bMeta)}
            </div>
        `;
    }

    private static renderCommercialPricingView(): string {
        return AdminCommercialBuilderUI.renderPricingView();
    }

    private static renderCommercialPartnershipsView(): string {
        return AdminCommercialBuilderUI.renderPartnershipsView();
    }

    private static attachCommercialSubnavEvents(app: any) {
        document.querySelectorAll('.adm-go-com-tab').forEach((btn) => {
            (btn as HTMLElement).onclick = () => {
                const target = btn.getAttribute('data-target-tab') as SettingsTabId | null;
                if (!target) return;
                this.activeTab = target;
                this.activeCategory = this.getCategoryForTab(target);
                this.render(app);
            };
        });
    }

    private static attachSubscribersEvents(app: any) {
        const loadOverview = async () => {
            try {
                const res = await AuthClient.authFetch('/api/admin/overview');
                const json = await res.json();
                if (res.ok && json?.ok) {
                    this.adminOverview = json;
                    if (this.activeTab.startsWith('comercial_')) this.render(app);
                } else {
                    if (res.status === 401) {
                        AuthClient.clearSessionInMemory();
                        this.adminOverview = null;
                        this.adminOverviewMsg = null;
                        this.render(app);
                        if (typeof app?.openLoginModal === 'function') app.openLoginModal();
                        return;
                    }
                    this.adminOverviewMsg = { kind: 'err', text: String(json?.error || 'Erro ao carregar assinantes.') };
                    this.render(app);
                }
            } catch (err: any) {
                this.adminOverviewMsg = { kind: 'err', text: String(err?.message || err) };
            }
        };

        if (!this.adminOverview) {
            void loadOverview();
            return;
        }

        const runAutoBackupSafe = async () => {
            try {
                const autoRes = await GoogleDriveBackupClient.maybeAutoBackup(this.adminOverview?.backupMeta);
                if (autoRes.backupMeta && this.adminOverview) {
                    this.adminOverview.backupMeta = autoRes.backupMeta;
                }
            } catch {}
        };

        document.querySelectorAll('.adm-jump-sec').forEach((btn) => {
            (btn as HTMLElement).onclick = () => {
                const targetId = btn.getAttribute('data-target') || '';
                const el = targetId ? document.getElementById(targetId) : null;
                if (el && typeof el.scrollIntoView === 'function') {
                    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            };
        });

        const btnRef = document.getElementById('adm-sub-refresh');
        if (btnRef) btnRef.onclick = () => { void loadOverview(); };

        // Confirmação explícita obrigatória para restauração de backup
        const btnConfirmCancel = document.getElementById('adm-confirm-restore-cancel');
        if (btnConfirmCancel) {
            btnConfirmCancel.onclick = () => {
                this.pendingRestoreConfirm = null;
                this.render(app);
            };
        }
        const btnConfirmExec = document.getElementById('adm-confirm-restore-exec');
        if (btnConfirmExec && this.pendingRestoreConfirm) {
            btnConfirmExec.onclick = async () => {
                const pending = this.pendingRestoreConfirm!;
                try {
                    const result = await AuthClient.restoreAdminBackup(pending.rawBackup, true);
                    this.pendingRestoreConfirm = null;
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: `Banco restaurado com sucesso (${result.migration.stats.usersCount} contas, ${result.migration.stats.projectsCount} projetos, esquema v${result.migration.sourceSchemaVersion} -> v${result.migration.targetSchemaVersion}).`,
                    };
                    await AuthClient.refreshCurrentUser();
                    await loadOverview();
                } catch (err: any) {
                    this.pendingRestoreConfirm = null;
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: String(err?.message || err || 'Falha ao restaurar backup.'),
                    };
                    this.render(app);
                }
            };
        }

        // Opção 1: HD Externo
        const btnExtSaveHd = document.getElementById('adm-ext-save-hd');
        if (btnExtSaveHd) {
            btnExtSaveHd.onclick = async () => {
                try {
                    const backup = await AuthClient.exportAdminBackup();
                    const resSave = await ExternalDriveBackupClient.pickAndSaveToExternalHd(backup);
                    await AuthClient.saveBackupMeta({ externalLastBackupAt: resSave.savedAt });
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text:
                            resSave.method === 'file_handle'
                                ? `Backup padronizado v${backup.schemaVersion} salvo e vinculado diretamente no arquivo "${resSave.fileName}" do seu HD Externo!`
                                : `Backup padronizado v${backup.schemaVersion} baixado ("${resSave.fileName}"). Salve-o na pasta do seu HD Externo.`,
                    };
                    await loadOverview();
                } catch (err: any) {
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: String(err?.message || err || 'Erro ao salvar backup no HD Externo.'),
                    };
                    this.render(app);
                }
            };
        }

        const btnExtDownload = document.getElementById('adm-ext-download');
        if (btnExtDownload) {
            btnExtDownload.onclick = async () => {
                try {
                    const backup = await AuthClient.exportAdminBackup();
                    const resDl = ExternalDriveBackupClient.downloadBackupJson(backup);
                    await AuthClient.saveBackupMeta({ externalLastBackupAt: resDl.savedAt });
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: `Backup completo v${backup.schemaVersion} baixado: ${resDl.fileName}`,
                    };
                    await loadOverview();
                } catch (err: any) {
                    this.adminOverviewMsg = { kind: 'err', text: String(err?.message || err) };
                    this.render(app);
                }
            };
        }

        const btnExtRestore = document.getElementById('adm-ext-restore');
        if (btnExtRestore) {
            btnExtRestore.onclick = async () => {
                try {
                    const picked = await ExternalDriveBackupClient.pickAndReadBackupFile();
                    const preview = await AuthClient.previewAdminBackup(picked.parsed);
                    this.pendingRestoreConfirm = {
                        sourceLabel: 'HD Externo / Arquivo Local',
                        fileName: picked.fileName,
                        rawBackup: picked.parsed,
                        preview,
                    };
                    this.render(app);
                } catch (err: any) {
                    this.adminOverviewMsg = { kind: 'err', text: String(err?.message || err) };
                    this.render(app);
                }
            };
        }

        // Opção 2: Google Drive Automático
        const btnGdriveConnect = document.getElementById('adm-gdrive-connect');
        if (btnGdriveConnect) {
            btnGdriveConnect.onclick = async () => {
                this.driveBusy = true;
                this.render(app);
                try {
                    const conn = await GoogleDriveBackupClient.connectGoogleDrive();
                    const folder = await GoogleDriveBackupClient.ensureBackupFolder(
                        this.adminOverview?.backupMeta?.gdriveFolderId
                    );
                    await AuthClient.saveBackupMeta({
                        gdriveFolderId: folder.folderId,
                        gdriveFolderUrl: folder.folderUrl,
                        gdriveAutoEnabled: true,
                    });
                    const listed = await GoogleDriveBackupClient.listBackupFiles(folder.folderId);
                    this.driveBackupFiles = listed.files;
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: `Google Drive conectado (${conn.email})! Pasta oficial "EditorAlfa_Backup_Oficial" pronta e backup automático ativado.`,
                    };
                    this.driveBusy = false;
                    await loadOverview();
                } catch (err: any) {
                    this.driveBusy = false;
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: String(err?.message || err || 'Não foi possível conectar ao Google Drive.'),
                    };
                    this.render(app);
                }
            };
        }

        const btnGdriveSaveNow = document.getElementById('adm-gdrive-save-now');
        if (btnGdriveSaveNow) {
            btnGdriveSaveNow.onclick = async () => {
                this.driveBusy = true;
                this.render(app);
                try {
                    const backup = await AuthClient.exportAdminBackup();
                    const { file, folder } = await GoogleDriveBackupClient.uploadStandardizedBackup(
                        backup,
                        this.adminOverview?.backupMeta?.gdriveFolderId
                    );
                    await AuthClient.saveBackupMeta({
                        gdriveFolderId: folder.folderId,
                        gdriveFolderUrl: folder.folderUrl,
                        gdriveLastBackupAt: new Date().toISOString(),
                    });
                    const listed = await GoogleDriveBackupClient.listBackupFiles(folder.folderId);
                    this.driveBackupFiles = listed.files;
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: `Backup "${file.name}" salvo automaticamente na pasta EditorAlfa_Backup_Oficial do Google Drive!`,
                    };
                    this.driveBusy = false;
                    await loadOverview();
                } catch (err: any) {
                    this.driveBusy = false;
                    this.adminOverviewMsg = { kind: 'err', text: String(err?.message || err) };
                    this.render(app);
                }
            };
        }

        const btnGdriveList = document.getElementById('adm-gdrive-list-btn');
        if (btnGdriveList) {
            btnGdriveList.onclick = async () => {
                this.driveBusy = true;
                this.render(app);
                try {
                    const listed = await GoogleDriveBackupClient.listBackupFiles(
                        this.adminOverview?.backupMeta?.gdriveFolderId
                    );
                    this.driveBackupFiles = listed.files;
                    if (listed.folder) {
                        await AuthClient.saveBackupMeta({
                            gdriveFolderId: listed.folder.folderId,
                            gdriveFolderUrl: listed.folder.folderUrl,
                        });
                    }
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text:
                            listed.files.length > 0
                                ? `${listed.files.length} backup(s) encontrado(s) na pasta EditorAlfa_Backup_Oficial.`
                                : 'Pasta encontrada, mas ainda não há arquivos de backup salvos nela. Clique em "Salvar Agora no Google Drive".',
                    };
                    this.driveBusy = false;
                    await loadOverview();
                } catch (err: any) {
                    this.driveBusy = false;
                    this.adminOverviewMsg = { kind: 'err', text: String(err?.message || err) };
                    this.render(app);
                }
            };
        }

        const btnGdriveDisconnect = document.getElementById('adm-gdrive-disconnect');
        if (btnGdriveDisconnect) {
            btnGdriveDisconnect.onclick = async () => {
                await GoogleDriveBackupClient.disconnectGoogleDrive();
                this.driveBackupFiles = [];
                this.adminOverviewMsg = { kind: 'ok', text: 'Sessão do Google Drive desconectada com segurança.' };
                this.render(app);
            };
        }

        const chkGdriveAuto = document.getElementById('adm-gdrive-auto-toggle') as HTMLInputElement | null;
        if (chkGdriveAuto) {
            chkGdriveAuto.onchange = async () => {
                try {
                    const updated = await AuthClient.saveBackupMeta({ gdriveAutoEnabled: chkGdriveAuto.checked });
                    if (this.adminOverview) this.adminOverview.backupMeta = updated;
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: updated.gdriveAutoEnabled
                            ? 'Backup automático no Google Drive ativado!'
                            : 'Backup automático no Google Drive pausado.',
                    };
                    this.render(app);
                } catch (err: any) {
                    this.adminOverviewMsg = { kind: 'err', text: String(err?.message || err) };
                    this.render(app);
                }
            };
        }

        const btnCopyDriveLink = document.getElementById('adm-gdrive-copy-link');
        if (btnCopyDriveLink) {
            btnCopyDriveLink.onclick = async () => {
                const url = this.adminOverview?.backupMeta?.gdriveFolderUrl || '';
                if (!url) return;
                try {
                    await navigator.clipboard.writeText(url);
                    btnCopyDriveLink.textContent = 'Link Copiado!';
                } catch {
                    btnCopyDriveLink.textContent = 'Use Abrir Pasta';
                }
            };
        }

        document.querySelectorAll('.adm-gdrive-restore-btn').forEach((btn) => {
            (btn as HTMLElement).onclick = async () => {
                const fileId = btn.getAttribute('data-file-id') || '';
                const fileName = btn.getAttribute('data-file-name') || 'backup_gdrive.json';
                if (!fileId) return;
                try {
                    const parsed = await GoogleDriveBackupClient.downloadBackupFile(fileId);
                    const preview = await AuthClient.previewAdminBackup(parsed);
                    this.pendingRestoreConfirm = {
                        sourceLabel: 'Google Drive (EditorAlfa_Backup_Oficial)',
                        fileName,
                        rawBackup: parsed,
                        preview,
                    };
                    this.render(app);
                } catch (err: any) {
                    this.adminOverviewMsg = { kind: 'err', text: String(err?.message || err) };
                    this.render(app);
                }
            };
        });

        const btnSavePublicUrl = document.getElementById('adm-public-url-save');
        if (btnSavePublicUrl) {
            btnSavePublicUrl.onclick = async () => {
                const inp = document.getElementById('adm-public-url-input') as HTMLInputElement | null;
                const rawVal = inp?.value.trim() || '';
                try {
                    const result = await AuthClient.savePublicAppUrl(rawVal);
                    if (inp) inp.value = result.publicAppUrl;
                    if (this.lastPreRegisteredInvite) {
                        this.setPersistedLastInvite({
                            ...this.lastPreRegisteredInvite,
                            link: result.publicAppUrl,
                        });
                    }
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: result.isAiStudioDevOrigin
                            ? `Link salvo para testes do Admin: ${result.publicAppUrl}. Quando publicar no Deploy ou domínio próprio, atualize aqui.`
                            : `Link ativo para convites salvo: ${result.publicAppUrl}`,
                    };
                    await runAutoBackupSafe();
                    await loadOverview();
                } catch (err: any) {
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: String(err?.message || err || 'Erro ao salvar link público.'),
                    };
                    this.render(app);
                }
            };
        }

        const btnUseCurrentPublicUrl = document.getElementById('adm-public-url-use-current');
        if (btnUseCurrentPublicUrl) {
            btnUseCurrentPublicUrl.onclick = async () => {
                const currentOrigin = sanitizePublicAppUrl(window.location.origin);
                if (!currentOrigin) return;
                const inp = document.getElementById('adm-public-url-input') as HTMLInputElement | null;
                if (inp) inp.value = currentOrigin;
                try {
                    const result = await AuthClient.savePublicAppUrl(currentOrigin);
                    if (this.lastPreRegisteredInvite) {
                        this.setPersistedLastInvite({
                            ...this.lastPreRegisteredInvite,
                            link: result.publicAppUrl,
                        });
                    }
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: `Link desta aba aplicado nos convites: ${result.publicAppUrl}`,
                    };
                    await runAutoBackupSafe();
                    await loadOverview();
                } catch (err: any) {
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: String(err?.message || err || 'Erro ao aplicar link atual.'),
                    };
                    this.render(app);
                }
            };
        }

        const btnCopyPublicUrl = document.getElementById('adm-public-url-copy');
        if (btnCopyPublicUrl) {
            btnCopyPublicUrl.onclick = async () => {
                const inp = document.getElementById('adm-public-url-input') as HTMLInputElement | null;
                const safeUrl = resolvePublicAppUrl(inp?.value || this.adminOverview?.publicAppUrl || AuthClient.getServerStatus()?.publicAppUrl);
                if (inp) inp.value = safeUrl;
                try {
                    await navigator.clipboard.writeText(safeUrl);
                    btnCopyPublicUrl.textContent = 'Link Copiado!';
                } catch {
                    btnCopyPublicUrl.textContent = 'Selecione no campo';
                }
            };
        }

        const btnGenPass = document.getElementById('adm-pre-gen-pass');
        if (btnGenPass) {
            btnGenPass.onclick = () => {
                const inp = document.getElementById('adm-pre-pass') as HTMLInputElement | null;
                if (inp) {
                    const rand = Math.floor(1000 + Math.random() * 9000);
                    inp.value = `alfa${rand}`;
                }
            };
        }

        const btnPreCreate = document.getElementById('adm-pre-create-btn');
        if (btnPreCreate) {
            btnPreCreate.onclick = async () => {
                const name = (document.getElementById('adm-pre-name') as HTMLInputElement)?.value.trim() || '';
                const email = (document.getElementById('adm-pre-email') as HTMLInputElement)?.value.trim() || '';
                const password = (document.getElementById('adm-pre-pass') as HTMLInputElement)?.value || '';
                const planChoice = (document.getElementById('adm-pre-plan') as HTMLSelectElement)?.value || 'subscriber_test';
                const plan: 'subscriber' | 'vip' = planChoice === 'vip' ? 'vip' : 'subscriber';
                const monthlyAiQuota = plan === 'vip' ? 1000 : 300;
                const planLabel =
                    planChoice === 'vip'
                        ? 'VIP / Cortesia (1000 IA)'
                        : planChoice === 'subscriber'
                        ? 'Assinante Liberado (300 IA)'
                        : 'Teste Gratuito / Sem Pagar (300 IA)';

                try {
                    const created = await AuthClient.adminPreRegisterUser({
                        name,
                        email,
                        password,
                        plan,
                        monthlyAiQuota,
                    });
                    const rawLinkInput = (document.getElementById('adm-public-url-input') as HTMLInputElement)?.value || '';
                    const link = resolvePublicAppUrl(
                        rawLinkInput || this.adminOverview?.publicAppUrl || AuthClient.getServerStatus()?.publicAppUrl
                    );
                    this.setPersistedLastInvite({
                        name: created.name,
                        email: created.email,
                        password,
                        planLabel,
                        link,
                    });
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: `Conta de ${created.name} (${created.email}) criada e já liberada! Copie ou envie o convite abaixo.`,
                    };
                    await runAutoBackupSafe();
                    await loadOverview();
                } catch (err: any) {
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: String(err?.message || err || 'Erro ao pré-cadastrar usuário.'),
                    };
                    this.render(app);
                }
            };
        }

        const syncPreInviteLink = (nextUrl: string) => {
            if (!this.lastPreRegisteredInvite) return;
            const safe = sanitizePublicAppUrl(nextUrl) || nextUrl.trim();
            if (!safe) return;
            this.setPersistedLastInvite({
                ...this.lastPreRegisteredInvite,
                link: safe,
            });
            const msg = buildPreRegisterInviteMessage(this.lastPreRegisteredInvite);
            const waLink = document.getElementById('adm-pre-wa-invite') as HTMLAnchorElement | null;
            if (waLink) waLink.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
            const testLink = document.getElementById('adm-pre-test-link') as HTMLAnchorElement | null;
            if (testLink) testLink.href = safe;
        };

        const inpPreInviteLink = document.getElementById('adm-pre-invite-link') as HTMLInputElement | null;
        if (inpPreInviteLink) {
            inpPreInviteLink.oninput = () => {
                syncPreInviteLink(inpPreInviteLink.value);
            };
        }

        const btnPreUseCurrent = document.getElementById('adm-pre-use-current-link');
        if (btnPreUseCurrent && this.lastPreRegisteredInvite) {
            btnPreUseCurrent.onclick = () => {
                const currentOrigin = sanitizePublicAppUrl(window.location.origin);
                if (!currentOrigin) return;
                if (inpPreInviteLink) inpPreInviteLink.value = currentOrigin;
                syncPreInviteLink(currentOrigin);
                this.render(app);
            };
        }

        const btnCopyInvite = document.getElementById('adm-pre-copy-invite');
        if (btnCopyInvite && this.lastPreRegisteredInvite) {
            btnCopyInvite.onclick = async () => {
                const linkVal = (document.getElementById('adm-pre-invite-link') as HTMLInputElement)?.value || this.lastPreRegisteredInvite!.link;
                const txt = buildPreRegisterInviteMessage({
                    ...this.lastPreRegisteredInvite!,
                    link: sanitizePublicAppUrl(linkVal) || this.lastPreRegisteredInvite!.link,
                });
                try {
                    await navigator.clipboard.writeText(txt);
                    btnCopyInvite.textContent = 'Convite Copiado!';
                } catch {
                    btnCopyInvite.textContent = 'Selecione e copie o texto ao lado';
                }
            };
        }

        const btnCloseInvite = document.getElementById('adm-pre-close-invite');
        if (btnCloseInvite) {
            btnCloseInvite.onclick = () => {
                this.setPersistedLastInvite(null);
                this.render(app);
            };
        }

        const btnDelCancel = document.getElementById('adm-confirm-delete-cancel');
        if (btnDelCancel) {
            btnDelCancel.onclick = () => {
                this.pendingDeleteUser = null;
                this.render(app);
            };
        }

        const btnDelExec = document.getElementById('adm-confirm-delete-exec');
        if (btnDelExec && this.pendingDeleteUser) {
            btnDelExec.onclick = async () => {
                const target = this.pendingDeleteUser!;
                try {
                    await AuthClient.adminDeleteUser(target.id);
                    if (this.lastPreRegisteredInvite?.email?.toLowerCase() === target.email.toLowerCase()) {
                        this.setPersistedLastInvite(null);
                    }
                    this.pendingDeleteUser = null;
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: `Conta de ${target.name} (${target.email}) excluída definitivamente.`,
                    };
                    await runAutoBackupSafe();
                    await loadOverview();
                } catch (err: any) {
                    this.pendingDeleteUser = null;
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: String(err?.message || err || 'Falha ao excluir conta.'),
                    };
                    this.render(app);
                }
            };
        }

        const btnInvClose = document.getElementById('adm-invite-modal-close');
        if (btnInvClose) {
            btnInvClose.onclick = () => {
                this.activeInviteUser = null;
                this.render(app);
            };
        }

        const syncInviteModalPreview = () => {
            if (!this.activeInviteUser) return;
            const inpLink = document.getElementById('adm-invite-link-input') as HTMLInputElement | null;
            const inpPass = document.getElementById('adm-invite-new-pass') as HTMLInputElement | null;
            const cleanLink = sanitizePublicAppUrl(inpLink?.value || '') || this.activeInviteUser.link;
            const passVal = inpPass ? inpPass.value.trim() : this.activeInviteUser.password;
            this.activeInviteUser = {
                ...this.activeInviteUser,
                link: cleanLink,
                password: passVal,
            };
            const msg = buildPreRegisterInviteMessage(this.activeInviteUser);
            const previewEl = document.getElementById('adm-invite-preview-text') as HTMLTextAreaElement | null;
            if (previewEl) previewEl.value = msg;
            const waEl = document.getElementById('adm-invite-modal-wa') as HTMLAnchorElement | null;
            if (waEl) waEl.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
            const testEl = document.getElementById('adm-invite-test-link') as HTMLAnchorElement | null;
            if (testEl) testEl.href = cleanLink;
            const noteEl = document.getElementById('adm-invite-link-note') as HTMLElement | null;
            if (noteEl) {
                const isPre = isAiStudioPreOrigin(cleanLink);
                const isDev = isPrivateAiStudioDevOrigin(cleanLink);
                noteEl.style.color = isPre ? '#fca5a5' : '#94a3b8';
                noteEl.textContent = isPre
                    ? 'Atenção: ais-pre- está retornando Service Unavailable. Clique em "Usar Link desta Aba" ou cole a URL publicada.'
                    : isDev
                    ? 'Modo teste (ais-dev-): funciona para você testar agora. Para terceiros externos, use o link do Deploy (.run.app) ou domínio próprio.'
                    : 'Link público pronto para envio.';
            }
        };

        const inpInvLink = document.getElementById('adm-invite-link-input') as HTMLInputElement | null;
        if (inpInvLink) {
            inpInvLink.oninput = () => syncInviteModalPreview();
        }

        const inpInvPass = document.getElementById('adm-invite-new-pass') as HTMLInputElement | null;
        if (inpInvPass) {
            inpInvPass.oninput = () => syncInviteModalPreview();
        }

        const btnInvUseCurrent = document.getElementById('adm-invite-use-current');
        if (btnInvUseCurrent && this.activeInviteUser) {
            btnInvUseCurrent.onclick = () => {
                const currentOrigin = sanitizePublicAppUrl(window.location.origin);
                if (!currentOrigin) return;
                if (inpInvLink) inpInvLink.value = currentOrigin;
                syncInviteModalPreview();
            };
        }

        const btnInvGenPass = document.getElementById('adm-invite-gen-pass');
        if (btnInvGenPass) {
            btnInvGenPass.onclick = () => {
                const inp = document.getElementById('adm-invite-new-pass') as HTMLInputElement | null;
                if (inp) {
                    const rand = Math.floor(1000 + Math.random() * 9000);
                    inp.value = `alfa${rand}`;
                    syncInviteModalPreview();
                }
            };
        }

        const btnInvSavePass = document.getElementById('adm-invite-save-pass');
        if (btnInvSavePass && this.activeInviteUser) {
            btnInvSavePass.onclick = async () => {
                const inp = document.getElementById('adm-invite-new-pass') as HTMLInputElement | null;
                const newPassword = inp?.value.trim() || '';
                if (newPassword.length < 6) {
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: 'Informe uma senha provisória com pelo menos 6 caracteres.',
                    };
                    this.render(app);
                    return;
                }
                const inpLink = document.getElementById('adm-invite-link-input') as HTMLInputElement | null;
                const cleanLink = sanitizePublicAppUrl(inpLink?.value || '') || this.activeInviteUser!.link;
                const target = this.activeInviteUser!;
                try {
                    await AuthClient.adminUpdateUser(target.id, { password: newPassword });
                    this.activeInviteUser = { ...target, password: newPassword, link: cleanLink };
                    this.setPersistedLastInvite({
                        name: target.name,
                        email: target.email,
                        password: newPassword,
                        planLabel: target.planLabel,
                        link: cleanLink,
                    });
                    this.adminOverviewMsg = {
                        kind: 'ok',
                        text: `Nova senha aplicada para ${target.name}. Mensagem de convite atualizada abaixo.`,
                    };
                    await runAutoBackupSafe();
                    await loadOverview();
                } catch (err: any) {
                    this.adminOverviewMsg = {
                        kind: 'err',
                        text: String(err?.message || err || 'Falha ao atualizar senha.'),
                    };
                    this.render(app);
                }
            };
        }

        const btnInvCopy = document.getElementById('adm-invite-modal-copy');
        if (btnInvCopy && this.activeInviteUser) {
            btnInvCopy.onclick = async () => {
                syncInviteModalPreview();
                const txt = buildPreRegisterInviteMessage(this.activeInviteUser!);
                try {
                    await navigator.clipboard.writeText(txt);
                    btnInvCopy.textContent = 'Convite Copiado!';
                } catch {
                    btnInvCopy.textContent = 'Copie na caixa acima';
                }
            };
        }

        const btnCreateV = document.getElementById('adm-voucher-create');
        if (btnCreateV) {
            btnCreateV.onclick = async () => {
                const code = (document.getElementById('adm-voucher-code') as HTMLInputElement)?.value || '';
                const plan = (document.getElementById('adm-voucher-plan') as HTMLSelectElement)?.value || 'subscriber';
                const monthlyAiQuota = Number((document.getElementById('adm-voucher-quota') as HTMLInputElement)?.value || 300);
                const maxUses = Number((document.getElementById('adm-voucher-uses') as HTMLInputElement)?.value || 1);
                const res = await AuthClient.authFetch('/api/admin/vouchers', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ code, plan, monthlyAiQuota, maxUses })
                });
                const json = await res.json().catch(() => ({}));
                this.adminOverviewMsg = res.ok
                    ? { kind: 'ok', text: `Voucher ${json?.voucher?.code} criado com sucesso!` }
                    : { kind: 'err', text: String(json?.error || 'Erro ao criar voucher.') };
                if (res.ok) await runAutoBackupSafe();
                await loadOverview();
            };
        }

        document.querySelectorAll('.adm-voucher-deact').forEach((btn) => {
            (btn as HTMLElement).onclick = async () => {
                const code = btn.getAttribute('data-code') || '';
                const res = await AuthClient.authFetch(`/api/admin/vouchers/${encodeURIComponent(code)}`, { method: 'DELETE' });
                if (res.ok) await runAutoBackupSafe();
                await loadOverview();
            };
        });

        document.querySelectorAll('.adm-usr-action').forEach((btn) => {
            (btn as HTMLElement).onclick = async () => {
                const uid = btn.getAttribute('data-uid') || '';
                const act = btn.getAttribute('data-act') || '';
                const targetUser = (this.adminOverview?.users || []).find((u: any) => u.id === uid);

                if (act === 'delete') {
                    if (!targetUser) return;
                    this.pendingDeleteUser = {
                        id: targetUser.id,
                        name: targetUser.name,
                        email: targetUser.email,
                    };
                    this.render(app);
                    return;
                }

                if (act === 'invite') {
                    if (!targetUser) return;
                    const rememberedPass =
                        this.lastPreRegisteredInvite?.email?.toLowerCase() === String(targetUser.email || '').toLowerCase()
                            ? this.lastPreRegisteredInvite.password
                            : '';
                    const link = resolvePublicAppUrl(
                        this.adminOverview?.publicAppUrl || AuthClient.getServerStatus()?.publicAppUrl
                    );
                    this.activeInviteUser = {
                        id: targetUser.id,
                        name: targetUser.name,
                        email: targetUser.email,
                        password: rememberedPass,
                        planLabel: `${targetUser.plan} (${targetUser.monthlyAiQuota} IA)`,
                        link,
                    };
                    this.render(app);
                    return;
                }

                const body: any = {};
                if (act === 'approve_sub') {
                    body.plan = 'subscriber';
                    body.planStatus = 'active';
                    body.monthlyAiQuota = 300;
                } else if (act === 'approve_vip') {
                    body.plan = 'vip';
                    body.planStatus = 'active';
                    body.monthlyAiQuota = 1000;
                } else if (act === 'reset_quota') {
                    body.resetQuota = true;
                } else if (act === 'suspend') {
                    body.planStatus = 'suspended';
                }
                const res = await AuthClient.authFetch(`/api/admin/users/${encodeURIComponent(uid)}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });
                if (res.status === 401) {
                    AuthClient.clearSessionInMemory();
                    this.adminOverview = null;
                    this.adminOverviewMsg = null;
                    this.render(app);
                    if (typeof app?.openLoginModal === 'function') app.openLoginModal();
                    return;
                }
                this.adminOverviewMsg = res.ok
                    ? { kind: 'ok', text: 'Conta atualizada com sucesso.' }
                    : { kind: 'err', text: 'Falha ao atualizar conta.' };
                if (res.ok) await runAutoBackupSafe();
                await loadOverview();
            };
        });
    }
}