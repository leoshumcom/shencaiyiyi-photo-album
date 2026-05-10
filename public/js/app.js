/* ============================================================
   🎮 ShenCaiYiYi.com — Pixel Photo Album Main App
   ============================================================ */

const API_BASE = '/api';
const R2_BASE = '/api/image';
let photosData = [];
let currentPhotoId = null;

// ---- Initialize ----
document.addEventListener('DOMContentLoaded', () => {
  initSearch();
  initScrollTop();
  initRandomButton();
  
  // Check for random query param
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('random') === '1') {
    loadRandomPhoto();
  } else {
    loadPhotos();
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

// ---- Load Photos ----
async function loadPhotos() {
  showLoader(true);
  
  const data = await apiGet('/photos');
  if (data && data.photos) {
    photosData = data.photos;
    renderPhotos(photosData);
    updateStats(data.stats);
    showLoader(false);
    
    if (photosData.length === 0) {
      document.getElementById('emptyState').style.display = 'block';
    }
  } else {
    showLoader(false);
    document.getElementById('emptyState').style.display = 'block';
  }
}

// ---- Render Photo Grid ----
function renderPhotos(photos) {
  const grid = document.getElementById('photoGrid');
  grid.innerHTML = '';

  photos.forEach(photo => {
    const card = document.createElement('div');
    card.className = 'photo-card';
    card.dataset.id = photo.id;

    card.innerHTML = `
      <div class="photo-frame">
        <img src="${R2_BASE}/${encodeURIComponent(photo.file)}" alt="${photo.name}" loading="lazy"
             onerror="this.parentElement.innerHTML='<div style=\\'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#333;color:#666;font-family:Press Start 2P,monospace;font-size:10px;text-align:center;padding:10px\\'>🖼️<br>图片丢失</div>'">
      </div>
      <div class="photo-info">
        <span class="photo-name">${photo.name}</span>
        <span class="photo-stats">
          <span class="like-badge">❤️ ${photo.likes || 0}</span>
          <span class="comment-badge">💬 ${photo.comments || 0}</span>
        </span>
      </div>
    `;

    card.addEventListener('click', () => openLightbox(photo.id));
    grid.appendChild(card);
  });
}

// ---- Lightbox ----
async function openLightbox(photoId) {
  currentPhotoId = photoId;
  const photo = photosData.find(p => p.id === photoId);
  if (!photo) return;

  const overlay = document.getElementById('lightbox');
  const img = document.getElementById('lightboxImg');
  const name = document.getElementById('lightboxName');
  const likeBtn = document.getElementById('lightboxLikeBtn');
  const likeCount = document.getElementById('lightboxLikeCount');

  img.src = `${R2_BASE}/${encodeURIComponent(photo.file)}`;
  name.textContent = photo.name;
  likeCount.textContent = photo.likes || 0;
  
  // Check if already liked
  const liked = localStorage.getItem(`liked_${photoId}`);
  likeBtn.classList.toggle('liked', liked === 'true');
  likeBtn.innerHTML = liked === 'true' ? '❤️ <span id="lightboxLikeCount">' + (photo.likes || 0) + '</span>' : '🤍 <span id="lightboxLikeCount">' + (photo.likes || 0) + '</span>';

  overlay.classList.add('show');
  document.body.style.overflow = 'hidden';

  // Load comments
  loadLightboxComments(photoId);
}

function closeLightbox() {
  document.getElementById('lightbox').classList.remove('show');
  document.body.style.overflow = '';
  currentPhotoId = null;
}

async function loadLightboxComments(photoId) {
  const container = document.getElementById('lightboxComments');
  const data = await apiGet(`/comments?id=${photoId}`);
  
  if (data && data.comments && data.comments.length > 0) {
    container.innerHTML = data.comments.map(c => `
      <div class="comment-item">
        <span class="comment-author">${escapeHtml(c.author || '匿名')}</span>
        <span class="comment-time">${formatTime(c.created_at)}</span>
        <div class="comment-text">${escapeHtml(c.text)}</div>
      </div>
    `).join('');
  } else {
    container.innerHTML = '<div class="no-comments">暂无留言，抢个沙发！</div>';
  }
}

// ---- Like ----
let likeCooldown = {};
async function handleLike(photoId, source) {
  const now = Date.now();
  if (likeCooldown[photoId] && now - likeCooldown[photoId] < 1000) return;
  likeCooldown[photoId] = now;

  const liked = localStorage.getItem(`liked_${photoId}`) === 'true';
  const action = liked ? 'unlike' : 'like';

  const result = await apiPost('/like', { id: photoId, action });
  if (result) {
    localStorage.setItem(`liked_${photoId}`, liked ? 'false' : 'true');
    const newCount = result.likes;

    // Update lightbox
    if (source === 'lightbox') {
      const likeBtn = document.getElementById('lightboxLikeBtn');
      const likeCount = document.getElementById('lightboxLikeCount');
      likeBtn.classList.toggle('liked', !liked);
      likeBtn.innerHTML = !liked ? '❤️ <span id="lightboxLikeCount">' + newCount + '</span>' : '🤍 <span id="lightboxLikeCount">' + newCount + '</span>';
      likeCount.textContent = newCount;
    }

    // Update photo data
    const photo = photosData.find(p => p.id === photoId);
    if (photo) photo.likes = newCount;

    // Re-render grid stats
    const badge = document.querySelector(`.photo-card[data-id="${photoId}"] .like-badge`);
    if (badge) badge.textContent = `❤️ ${newCount}`;

    updateStats();
    showToast(liked ? '👎 取消点赞' : '👍 点赞成功！');
  }
}

// ---- Comments ----
async function handleComment(photoId, nameInput, textInput, containerId) {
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
    
    // Reload comments
    if (containerId === 'lightboxComments') {
      loadLightboxComments(photoId);
    }

    // Update comment count in grid
    const photo = photosData.find(p => p.id === photoId);
    if (photo) photo.comments = (photo.comments || 0) + 1;
    const badge = document.querySelector(`.photo-card[data-id="${photoId}"] .comment-badge`);
    if (badge) badge.textContent = `💬 ${photo ? photo.comments : 0}`;
    
    updateStats();
  } else {
    showToast('❌ 留言失败，请重试');
  }
}

// ---- Stats ----
async function updateStats(stats) {
  if (!stats) {
    stats = await apiGet('/stats');
  }
  if (!stats) return;

  document.getElementById('totalPhotos').textContent = stats.totalPhotos || 0;
  document.getElementById('totalLikes').textContent = stats.totalLikes || 0;
  document.getElementById('totalComments').textContent = stats.totalComments || 0;
}

// ---- Search ----
function initSearch() {
  const input = document.getElementById('searchInput');
  let debounceTimer;

  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const query = input.value.toLowerCase().trim();
      if (!query) {
        renderPhotos(photosData);
        return;
      }
      const filtered = photosData.filter(p =>
        p.name.toLowerCase().includes(query) ||
        (p.description && p.description.toLowerCase().includes(query)) ||
        (p.tags && p.tags.some(t => t.toLowerCase().includes(query)))
      );
      renderPhotos(filtered);
    }, 300);
  });
}

// ---- Random Photo ----
function initRandomButton() {
  const btn = document.getElementById('randomPhotoBtn');
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    loadRandomPhoto();
  });
}

async function loadRandomPhoto() {
  if (photosData.length > 0) {
    const random = photosData[Math.floor(Math.random() * photosData.length)];
    openLightbox(random.id);
  } else {
    const data = await apiGet('/photos?random=1');
    if (data && data.photos && data.photos.length > 0) {
      openLightbox(data.photos[0].id);
    }
  }
}

// ---- Scroll to Top ----
function initScrollTop() {
  const btn = document.getElementById('scrollTop');
  window.addEventListener('scroll', () => {
    btn.classList.toggle('show', window.scrollY > 300);
  });
  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// ---- Toast ----
function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

// ---- Helpers ----
function showLoader(show) {
  document.getElementById('loader').style.display = show ? 'flex' : 'none';
  if (!show) document.getElementById('loader').remove();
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

// ---- Event Listeners ----

// Lightbox close
document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
document.getElementById('lightbox').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeLightbox();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeLightbox();
});

// Lightbox like
document.getElementById('lightboxLikeBtn').addEventListener('click', () => {
  if (currentPhotoId) handleLike(currentPhotoId, 'lightbox');
});

// Lightbox comment
document.getElementById('lightboxCommentBtn').addEventListener('click', () => {
  if (currentPhotoId) {
    handleComment(
      currentPhotoId,
      document.getElementById('lightboxCommentName'),
      document.getElementById('lightboxCommentText'),
      'lightboxComments'
    );
  }
});
document.getElementById('lightboxCommentText').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    document.getElementById('lightboxCommentBtn').click();
  }
});
