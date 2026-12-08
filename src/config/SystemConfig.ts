
/**
 * SYSTEM CONFIGURATION SINGLETON
 * Centraliza o estado do AdminSettings e serve como barramento de eventos para Logs.
 * ARQUITETURA GIC-010
 */

export interface LogEntry {
    id: number;
    module: string; // 'Fiscal', 'Search', 'Orchestrator', 'System'
    status: string; // 'INFO', 'WARN', 'CRITICAL', 'SUCCESS'
    msg: string;
    time: string;
}

export const SystemConfig = {
    // Parâmetros de Agentes
    fiscalSensitivity: 80, // 0 a 100 (Input UI)
    ragDepth: 'Standard', // 'Superficial', 'Standard', 'Deep'
    statusRAG: true, // Master Switch para o RAG
    
    // Parâmetros de Fluxo (Orchestrator)
    maxRetries: 3,
    retryInterval: 1500, // ms
    
    // Parâmetros Estruturais (Macro - MPL)
    mplIntroPercent: 8.5,
    mplConclusionPercent: 7.0,
    
    // Parâmetros Estruturais (Micro - TSAC / Bonecas Russas)
    tsacTopicPercent: 15,
    tsacSustentationPercent: 37,
    tsacArgumentationPercent: 33,
    tsacConclusionPercent: 15,
    
    // Limites Físicos e Mancha Gráfica
    linesPerPage: 32,
    charsPerPage: 2300,
    linesPerTsacBlock: 45,
    
    // Limites de Parágrafo e Citação
    minSentencesPerParagraph: 2,
    maxSentencesPerParagraph: 4,
    maxLinesPerSentence: 2,
    maxLinesShortCitation: 3,
    maxLinesLongCitation: 8,

    // Telemetria
    logs: [] as LogEntry[],
    
    // Listeners para atualização da UI em tempo real
    _listeners: [] as Function[],

    // Propriedade Computada: Rigor Fiscal (Float 0.0 - 1.0)
    // 100 Sensitivity -> 0.0 Temp (Máximo Rigor)
    // 0 Sensitivity -> 1.0 Temp (Mínimo Rigor)
    get rigorFiscal(): number {
        return parseFloat(((100 - this.fiscalSensitivity) / 100).toFixed(2));
    },

    log(module: string, status: string, msg: string) {
        const entry: LogEntry = {
            id: Date.now(),
            module,
            status,
            msg,
            time: new Date().toLocaleTimeString()
        };
        
        // Buffer circular de 50 logs
        this.logs.unshift(entry);
        if (this.logs.length > 50) this.logs.pop();

        this.notifyListeners();
        console.log(`[${module}][${status}] ${msg}`);
    },

    subscribe(callback: Function) {
        this._listeners.push(callback);
    },

    unsubscribe(callback: Function) {
        this._listeners = this._listeners.filter(l => l !== callback);
    },

    notifyListeners() {
        this._listeners.forEach(cb => cb());
    }
};
