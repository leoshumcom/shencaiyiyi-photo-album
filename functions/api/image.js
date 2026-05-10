/* ============================================================
   🎮 ShenCaiYiYi.com — Image Proxy API
   Serves images from private R2 bucket through Cloudflare Workers
   ============================================================ */

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);

  // Extract filename from path: /api/image/filename.jpg
  const filename = url.pathname.replace('/api/image/', '');

  if (!filename) {
    return new Response('Missing filename', { status: 400 });
  }

  try {
    const object = await env.PHOTOS_BUCKET.get(filename);
    
    if (!object) {
      return new Response('Image not found', { status: 404 });
    }

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');

    return new Response(object.body, {
      headers,
    });
  } catch (err) {
    console.error('Image serve error:', err);
    return new Response('Internal error', { status: 500 });
  }
}
