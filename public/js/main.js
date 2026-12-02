document.addEventListener('DOMContentLoaded', () => {
  // Mobile nav
  const navToggle = document.getElementById('navToggle');
  const mainNav = document.getElementById('mainNav');
  if (navToggle && mainNav) {
    navToggle.addEventListener('click', () => mainNav.classList.toggle('open'));
  }

  // User dropdown
  const userBtn = document.getElementById('userMenuBtn');
  const dropdown = document.getElementById('userDropdown');
  if (userBtn && dropdown) {
    userBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.classList.toggle('open');
    });
    document.addEventListener('click', () => dropdown.classList.remove('open'));
  }

  // Watchlist toggle
  document.querySelectorAll('[data-watchlist]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.watchlist;
      try {
        const res = await fetch(`/movies/${id}/watchlist`, { method: 'POST', headers: { 'Accept': 'application/json' } });
        const data = await res.json();
        if (data.added) {
          btn.textContent = '✓ In My List';
          btn.classList.add('active');
        } else {
          btn.textContent = '+ My List';
          btn.classList.remove('active');
        }
      } catch (e) {
        console.error(e);
      }
    });
  });
});

// Video player helper (used on movie page)
async function initPlayer(movieId, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  try {
    const res = await fetch(`/movies/${movieId}/stream`, {
      headers: { 'Accept': 'application/json' }
    });
    const data = await res.json();

    if (!res.ok) {
      container.innerHTML = `
        <div class="player-message">
          <h3>${data.code === 'PREMIUM_REQUIRED' ? 'Premium Required' : 'Unavailable'}</h3>
          <p>${data.error || 'Unable to load stream.'}</p>
          ${data.code === 'PREMIUM_REQUIRED' ? '<p style="margin-top:1rem"><a href="/profile" class="btn btn-gold">View Membership</a></p>' : ''}
        </div>`;
      return;
    }

    container.innerHTML = '';
    if (data.streamUrl.includes('archive.org/embed/')) {
      const frame = document.createElement('iframe');
      frame.src = data.streamUrl;
      frame.title = `${data.title} video player`;
      frame.allow = 'autoplay; fullscreen; picture-in-picture';
      frame.allowFullscreen = true;
      frame.loading = 'lazy';
      frame.style.width = '100%';
      frame.style.aspectRatio = '16 / 9';
      frame.style.border = '0';
      container.appendChild(frame);
      return;
    }

    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.src = data.streamUrl;
    video.style.width = '100%';
    video.style.height = '100%';
    video.addEventListener('error', () => {
      container.innerHTML = '<div class="player-message"><h3>Stream Error</h3><p>The video source may be offline or incompatible. Try the source page or download option.</p></div>';
    });
    let lastSent = 0;
    video.addEventListener('timeupdate', () => {
      if (video.duration && video.currentTime - lastSent > 10) {
        lastSent = video.currentTime;
        fetch(`/movies/${movieId}/progress`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ progress: video.currentTime / video.duration }) }).catch(() => {});
      }
    });
    container.appendChild(video);
  } catch (err) {
    container.innerHTML = `
      <div class="player-message">
        <h3>Connection Error</h3>
        <p>Could not reach the streaming service. Please try again.</p>
      </div>`;
  }
}
