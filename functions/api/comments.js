/* ============================================================
   🎮 ShenCaiYiYi.com — Comments API
   ============================================================ */

export async function onRequest(context) {
  const { request, env } = context;

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // GET: list comments for a photo
    if (request.method === 'GET') {
      const url = new URL(request.url);
      const photoId = url.searchParams.get('id');

      if (!photoId) {
        return new Response(JSON.stringify({ error: 'Missing photo id' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }

      // List all comments for this photo
      const prefix = `comment:${photoId}:`;
      const commentKeys = await env.SHENCAIYIYI_KV.list({ prefix });
      
      const comments = [];
      for (const key of commentKeys.keys) {
        const val = await env.SHENCAIYIYI_KV.get(key.name);
        if (val) {
          const comment = JSON.parse(val);
          comments.push({
            id: key.name,
            author: comment.author,
            text: comment.text,
            created_at: comment.created_at
          });
        }
      }

      // Sort by newest first
      comments.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      return new Response(JSON.stringify({ comments }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    // POST: add a comment
    if (request.method === 'POST') {
      const body = await request.json();
      const { id, author, text } = body;

      if (!id) {
        return new Response(JSON.stringify({ error: 'Missing photo id' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }

      if (!text || text.trim().length === 0) {
        return new Response(JSON.stringify({ error: '留言不能为空' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }

      // Length checks
      const safeText = text.trim().substring(0, 200);
      const safeAuthor = (author || '匿名').trim().substring(0, 20);

      // Rate limiting by IP
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const rateKey = `comment_rate:${ip}`;
      const lastComment = await env.SHENCAIYIYI_KV.get(rateKey);
      
      if (lastComment && (Date.now() - parseInt(lastComment)) < 10000) { // 10 seconds
        return new Response(JSON.stringify({ error: '操作太快了，请稍后再试' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }

      // Create comment
      const timestamp = new Date().toISOString();
      const commentKey = `comment:${id}:${Date.now()}:${Math.random().toString(36).substring(2, 8)}`;
      
      const comment = {
        author: safeAuthor,
        text: safeText,
        created_at: timestamp
      };

      await env.SHENCAIYIYI_KV.put(commentKey, JSON.stringify(comment));
      await env.SHENCAIYIYI_KV.put(rateKey, Date.now().toString());

      return new Response(JSON.stringify({
        success: true,
        comment: { ...comment, id: commentKey }
      }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });

  } catch (err) {
    console.error('Comments API error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
}
