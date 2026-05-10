/* ============================================================
   🎮 ShenCaiYiYi.com — Image Proxy API
   Serves images from private R2 bucket through Cloudflare Pages Functions
   ============================================================ */

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.tiff': 'image/tiff',
  '.tif': 'image/tiff',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
};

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

    // Determine content type from extension
    const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('Content-Type', contentType);
    headers.set('etag', object.httpEtag);
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('Access-Control-Allow-Origin', '*');

    return new Response(object.body, {
      headers,
    });
  } catch (err) {
    console.error('Image serve error:', err);
    return new Response('Internal error', { status: 500 });
  }
}
