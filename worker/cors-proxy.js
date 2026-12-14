// Relais CORS personnel pour l'import de recettes (facultatif).
// À déployer gratuitement sur Cloudflare Workers (voir README, section « Mon propre relais »).
// Variable d'environnement facultative KEY : si elle est définie, le relais exige ?key=… dans l'adresse.

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'GET') return new Response('Méthode non autorisée', { status: 405, headers: cors });

    const u = new URL(request.url);
    if (env.KEY && u.searchParams.get('key') !== env.KEY) {
      return new Response('Accès refusé', { status: 403, headers: cors });
    }
    const target = u.searchParams.get('url');
    if (!target || !/^https?:\/\//i.test(target)) {
      return new Response('Paramètre « url » manquant ou invalide', { status: 400, headers: cors });
    }

    const res = await fetch(target, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,image/avif,image/webp,image/*;q=0.9,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.6',
      },
    });
    const headers = new Headers(cors);
    headers.set('Content-Type', res.headers.get('Content-Type') || 'application/octet-stream');
    headers.set('Cache-Control', 'public, max-age=3600');
    return new Response(res.body, { status: res.status, headers });
  },
};
