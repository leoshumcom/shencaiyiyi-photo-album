/* ============================================================
   🎮 ShenCaiYiYi.com — Like API
   ============================================================ */

export async function onRequest(context) {
  const { request, env } = context;

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }

  try {
    const body = await request.json();
    const { id, action } = body;

    if (!id) {
      return new Response(JSON.stringify({ error: 'Missing photo id' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    // Rate limiting by IP
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rateKey = `liked:${id}:${ip}`;
    const lastLike = await env.SHENCAIYIYI_KV.get(rateKey);
    
    if (action === 'like') {
      if (lastLike) {
        // Already liked within rate limit window (1 hour)
        const timeSince = Date.now() - parseInt(lastLike);
        if (timeSince < 60000) { // 1 minute cooldown
          return new Response(JSON.stringify({ error: '请稍后再点赞' }), {
            status: 429,
            headers: { 'Content-Type': 'application/json', ...corsHeaders }
          });
        }
      }

      // Increment like count
      let count = parseInt(await env.SHENCAIYIYI_KV.get(`like:${id}`) || '0');
      count++;
      await env.SHENCAIYIYI_KV.put(`like:${id}`, count.toString());
      await env.SHENCAIYIYI_KV.put(rateKey, Date.now().toString());
      
      return new Response(JSON.stringify({ likes: count }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
      
    } else if (action === 'unlike') {
      let count = parseInt(await env.SHENCAIYIYI_KV.get(`like:${id}`) || '0');
      if (count > 0) count--;
      await env.SHENCAIYIYI_KV.put(`like:${id}`, count.toString());
      await env.SHENCAIYIYI_KV.delete(rateKey);
      
      return new Response(JSON.stringify({ likes: count }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });

  } catch (err) {
    console.error('Like API error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}
