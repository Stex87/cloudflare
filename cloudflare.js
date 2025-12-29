// Configurazione: inserisci qui l'URL del tuo sito sorgente
const SITE_URL = 'https://retrohead.netsons.org';

// Evento che gestisce tutte le richieste HTTP
addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  // 1. Prendi l'URL della richiesta originale
  const url = new URL(request.url);
  
  // 2. Costruisci la nuova URL puntando al sito sorgente
  // Conserva il percorso (pathname) e i parametri (search)
  const targetUrl = new URL(url.pathname + url.search, SITE_URL);

  // 3. Prepara gli header per la richiesta in avanti (forward)
  const headers = new Headers(request.headers);
  
  // Imposta l'Host header corretto per il sito di destinazione
  headers.set('Host', targetUrl.hostname);
  
  // Aggiungi l'IP originale del visitatore (se disponibile)
  headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '');

  // 4. Effettua la richiesta al sito sorgente
  try {
    const response = await fetch(targetUrl.toString(), {
      method: request.method,
      headers: headers,
      body: request.body,
      redirect: 'manual' // Gestiamo noi i reindirizzamenti
    });

    // 5. Prepara la risposta da inviare al browser
    const responseHeaders = new Headers(response.headers);
    
    // Riscrivi gli URL nei header (come Location per i reindirizzamenti)
    if (responseHeaders.has('Location')) {
      const location = responseHeaders.get('Location');
      if (location.startsWith(SITE_URL)) {
        responseHeaders.set('Location', location.replace(SITE_URL, url.origin));
      }
    }
    
    // Imposta gli header di sicurezza appropriati
    responseHeaders.set('X-Proxy-Served-By', 'Cloudflare-Worker');
    
    // 6. Se è HTML, riscrivi i link nel corpo della risposta
    const contentType = responseHeaders.get('Content-Type') || '';
    if (contentType.includes('text/html')) {
      const text = await response.text();
      const rewrittenText = text.replace(
        new RegExp(SITE_URL.replace(/\./g, '\\.'), 'g'), 
        url.origin
      );
      
      return new Response(rewrittenText, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders
      });
    }
    
    // 7. Per altri tipi di contenuto (immagini, CSS, JS), restituisci direttamente
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders
    });
    
  } catch (error) {
    // 8. Gestione errori
    return new Response(`Errore del proxy: ${error.message}`, {
      status: 502,
      headers: { 'Content-Type': 'text/plain' }
    });
  }
}