/* ============================================================
   🎮 ShenCaiYiYi.com — Photo Detail Page
   ============================================================ */

const API_BASE = '/api';
const R2_BASE = 'https://pub-<YOUR_PUBLIC_BUCKET_URL>.r2.dev';
let photoId = null;

// ---- Initialize ----
document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  photoId = urlParams.get('id');
  
  if (photoId) {
    loadPhotoDetail(photoId);
  } else {
    // No ID specified, show error
    document.getElementById('photoLoader').style.display = 'none';
    document.getElementById('photoError').style.display = 'block';
  }
});

// ---- API Calls ----
async function apiGet(endpoint) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('API GET error:', err);
    return null;
  }
}

async function apiPost(endpoint, data) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('API POST error:', err);
    return null;
  }
}

// ---- Load Photo Detail ----
async function loadPhotoDetail(id) {
  showLoader(true);
  
  const data = await apiGet(`/photos?id=${id}`);
  if (data && data.photo) {
    renderDetail(data.photo);
    loadComments(id);
    showLoader(false);
    document.getElementById('photoContent').style.display = 'block';
  } else {
    showLoader(false);
    document.getElementById('photoError').style.display = 'block';
  }
}

// ---- Render Detail ----
function renderDetail(photo) {
  document.getElementById('detailPhotoImg').src = `${R2_BASE}/${photo.file}`;
  document.getElementById('detailPhotoName').textContent = photo.name;
  document.getElementById('detailDescription').textContent = photo.description || '没有描述信息。';
  document.getElementById('detailLikeCount').textContent = `❤️ ${photo.likes || 0}`;
  
  const likeBtn = document.getElementById('detailLikeBtn');
  const liked = localStorage.getItem(`liked_${photo.id}`) === 'true';
  likeBtn.classList.toggle('liked', liked);
  likeBtn.textContent = liked ? '❤️ 已赞' : '👍 点赞';
  
  // Set page title
  document.title = `🎮 ${photo.name} — ShenCaiYiYi`;
}

// ---- Load Comments ----
async function loadComments(id) {
  const container = document.getElementById('detailCommentsList');
  const data = await apiGet(`/comments?id=${id}`);
  
  if (data && data.comments && data.comments.length > 0) {
    container.innerHTML = data.comments.map(c => `
      <div class="comment-item">
        <span class="comment-author">${escapeHtml(c.author || '匿名')}</span>
        <span class="comment-time">${formatTime(c.created_at)}</span>
        <div class="comment-text">${escapeHtml(c.text)}</div>
      </div>
    `).join('');
  }
}

// ---- Like ----
let likeCooldown = {};
document.getElementById('detailLikeBtn').addEventListener('click', async () => {
  const now = Date.now();
  if (likeCooldown[photoId] && now - likeCooldown[photoId] < 1000) return;
  likeCooldown[photoId] = now;

  const liked = localStorage.getItem(`liked_${photoId}`) === 'true';
  const action = liked ? 'unlike' : 'like';

  const result = await apiPost('/like', { id: photoId, action });
  if (result) {
    localStorage.setItem(`liked_${photoId}`, liked ? 'false' : 'true');
    const btn = document.getElementById('detailLikeBtn');
    const count = document.getElementById('detailLikeCount');
    
    btn.classList.toggle('liked', !liked);
    btn.textContent = !liked ? '❤️ 已赞' : '👍 点赞';
    count.textContent = `❤️ ${result.likes}`;
    
    showToast(liked ? '👎 取消点赞' : '👍 点赞成功！');
  }
});

// ---- Submit Comment ----
document.getElementById('detailCommentBtn').addEventListener('click', async () => {
  const nameInput = document.getElementById('detailCommentName');
  const textInput = document.getElementById('detailCommentText');
  const name = nameInput.value.trim() || '匿名';
  const text = textInput.value.trim();
  
  if (!text) {
    showToast('⚠️ 请输入留言内容');
    return;
  }

  const result = await apiPost('/comments', { id: photoId, author: name, text });
  if (result) {
    textInput.value = '';
    showToast('💬 留言成功！');
    loadComments(photoId);
    
    // Update comment count in UI
    const commentCount = document.querySelector('.comments-title');
    if (commentCount) {
      const match = commentCount.textContent.match(/(\d+)/);
      const current = match ? parseInt(match[1]) : 0;
      commentCount.textContent = `💬 留言板 (${current + 1})`;
    }
  } else {
    showToast('❌ 留言失败，请重试');
  }
});

// Allow Enter to submit comment
document.getElementById('detailCommentText').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    document.getElementById('detailCommentBtn').click();
  }
});

// ---- Helpers ----
function showLoader(show) {
  document.getElementById('photoLoader').style.display = show ? 'flex' : 'none';
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const diff = Math.floor((now - d) / 1000);
  
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff / 60) + '分钟前';
  if (diff < 86400) return Math.floor(diff / 3600) + '小时前';
  if (diff < 2592000) return Math.floor(diff / 86400) + '天前';
  
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
