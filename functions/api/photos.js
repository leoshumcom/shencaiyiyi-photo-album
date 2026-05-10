/* ============================================================
   🎮 ShenCaiYiYi.com — Photos API
   ============================================================ */

// Photo metadata is stored in KV under key "photo_manifest"
// Format: JSON array of photo objects:
// { id, file, name, description, tags, created_at, likes, comments }

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const photoId = url.searchParams.get('id');
  const random = url.searchParams.get('random');

  // Handle CORS
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get manifest from KV
    let manifestJSON = await env.SHENCAIYIYI_KV.get('photo_manifest');
    let photos = [];
    
    if (manifestJSON) {
      photos = JSON.parse(manifestJSON);
    }

    // Get likes and comments counts
    const enrichedPhotos = await Promise.all(photos.map(async (p) => {
      const likeCount = parseInt(await env.SHENCAIYIYI_KV.get(`like:${p.id}`) || '0');
      const commentKeys = await env.SHENCAIYIYI_KV.list({ prefix: `comment:${p.id}:` });
      return { ...p, likes: likeCount, comments: commentKeys.keys.length };
    }));

    // Single photo
    if (photoId) {
      const photo = enrichedPhotos.find(p => p.id === photoId);
      if (photo) {
        return new Response(JSON.stringify({ photo }), {
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
      return new Response(JSON.stringify({ error: 'Photo not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    // Random photo
    if (random) {
      const shuffled = enrichedPhotos.sort(() => Math.random() - 0.5);
      return new Response(JSON.stringify({ photos: shuffled.slice(0, 1) }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    // All photos
    return new Response(JSON.stringify({ photos: enrichedPhotos }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });

  } catch (err) {
    console.error('Photos API error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}
