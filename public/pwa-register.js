// Isola o registro do PWA do fluxo acadêmico.
if ('serviceWorker' in navigator && window.isSecureContext) {
  const scriptURL = new URL(document.currentScript.src);
  const workerURL = new URL('./sw.js', scriptURL);
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(workerURL.href, { scope: new URL('./', scriptURL).pathname })
      .catch(error => console.warn('[Editor Alfa] Registro do PWA indisponível:', error.message));
  }, { once: true });
}
