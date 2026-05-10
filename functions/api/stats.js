/* ============================================================
   🎮 ShenCaiYiYi.com — Stats API
   ============================================================ */

export async function onRequest(context) {
  const { request, env } = context;

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Count all photos
    const manifestJSON = await env.SHENCAIYIYI_KV.get('photo_manifest');
    const photos = manifestJSON ? JSON.parse(manifestJSON) : [];
    const totalPhotos = photos.length;

    // Count all likes
    const likeKeys = await env.SHENCAIYIYI_KV.list({ prefix: 'like:' });
    let totalLikes = 0;
    for (const key of likeKeys.keys) {
      const val = await env.SHENCAIYIYI_KV.get(key.name);
      totalLikes += parseInt(val || '0');
    }

    // Count all comments
    const commentKeys = await env.SHENCAIYIYI_KV.list({ prefix: 'comment:' });
    const totalComments = commentKeys.keys.length;

    return new Response(JSON.stringify({
      totalPhotos,
      totalLikes,
      totalComments
    }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });

  } catch (err) {
    console.error('Stats API error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}
