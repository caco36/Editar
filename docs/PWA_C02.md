# Editor Alfa — base PWA C02

Implementados manifesto relativo à instalação, ícones PNG 192/512, registro isolado e service worker.
O cache armazena apenas a página informativa offline. Não armazena trabalhos, respostas Gemini, APIs, documentação ou a interface autenticada.
O worker respeita seu escopo; não força atualização ou recarregamento durante edição. Atualizações aguardam o ciclo normal do navegador.

Não oferece edição offline nesta etapa. Fontes e ícones externos da interface continuam exigindo rede. Registro exige HTTPS ou localhost.
O caminho final da aplicação e o escopo precisam ser conferidos na Hostinger; manifesto relativo não resolve sozinho as rotas absolutas da aplicação existente.
Este commit não publica nem registra worker no domínio letralfa.com.br por si só.

Verificação: compilação Vite, lint e validação estrutural local; instalação real e comportamento em navegador/Hostinger permanecem pendentes.
