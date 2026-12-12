const $ = id => document.getElementById(id);
const gallery = $('gallery');
const lightbox = $('lightbox');
const lbImg = $('lbImg');
const lbCaption = $('lbCaption');
const searchInput = $('searchInput');
const uploadInput = $('uploadInput');
const emptyMsg = $('emptyMsg');
const playBtn = $('lbPlay');
const zoomBtn = $('lbZoom');
const filterBtns = document.querySelectorAll('.filter-btn');

let currentFilter = 'all';
let currentIndex = 0;
let lastFocused = null;
let slideTimer = null;
let zoomed = false;
let baseRect = null;

const allItems = () => Array.from(gallery.querySelectorAll('.item'));
const visibleItems = () => allItems().filter(item => !item.classList.contains('hide'));

function prepareItem(item) {
  item.tabIndex = 0;
  item.setAttribute('role', 'button');
}
allItems().forEach(prepareItem);

/* ---------- Dark mode ---------- */
const root = document.documentElement;
const themeBtn = $('themeBtn');

function setTheme(theme) {
  root.dataset.theme = theme;
  themeBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
  try { localStorage.setItem('theme', theme); } catch (e) {}
}
let savedTheme = null;
try { savedTheme = localStorage.getItem('theme'); } catch (e) {}
setTheme(savedTheme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));

/* ---------- Filter + Search ---------- */
function applyFilters() {
  const query = searchInput.value.trim().toLowerCase();
  let count = 0;
  allItems().forEach(item => {
    const name = (item.querySelector('img').alt || '').toLowerCase();
    const matchCategory = currentFilter === 'all' || item.dataset.category === currentFilter;
    const show = matchCategory && name.includes(query);
    item.classList.toggle('hide', !show);
    if (show) count++;
  });
  emptyMsg.hidden = count > 0;
}

function setFilter(filter) {
  currentFilter = filter;
  filterBtns.forEach(btn => btn.classList.toggle('active', btn.dataset.filter === filter));
  applyFilters();
}

filterBtns.forEach(btn => btn.addEventListener('click', () => setFilter(btn.dataset.filter)));
searchInput.addEventListener('input', applyFilters);

/* ---------- Upload ---------- */
$('uploadBtn').addEventListener('click', () => uploadInput.click());
uploadInput.addEventListener('change', () => {
  const files = Array.from(uploadInput.files).filter(f => f.type.startsWith('image/'));
  files.forEach(file => {
    const name = file.name.replace(/\.[^.]+$/, '');
    const fig = document.createElement('figure');
    fig.className = 'item';
    fig.dataset.category = 'uploads';
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    img.alt = name;
    const cap = document.createElement('figcaption');
    cap.textContent = name;
    fig.append(img, cap);
    prepareItem(fig);
    gallery.prepend(fig);
  });
  uploadInput.value = '';
  if (files.length) {
    searchInput.value = '';
    setFilter('all');
  }
});

/* ---------- Zoom ---------- */
function setOrigin(e) {
  if (!baseRect) return;
  const x = Math.min(Math.max((e.clientX - baseRect.left) / baseRect.width, 0), 1) * 100;
  const y = Math.min(Math.max((e.clientY - baseRect.top) / baseRect.height, 0), 1) * 100;
  lbImg.style.transformOrigin = x + '% ' + y + '%';
}

function resetZoom() {
  zoomed = false;
  baseRect = null;
  lbImg.classList.remove('zoomed');
  lbImg.style.transformOrigin = 'center';
  zoomBtn.textContent = '+';
}

function toggleZoom(e) {
  if (zoomed) {
    resetZoom();
    return;
  }
  baseRect = lbImg.getBoundingClientRect();
  zoomed = true;
  lbImg.classList.add('zoomed');
  zoomBtn.textContent = '−';
  if (e && e.clientX !== undefined) setOrigin(e);
}

lbImg.addEventListener('click', toggleZoom);
lbImg.addEventListener('mousemove', e => { if (zoomed) setOrigin(e); });
zoomBtn.addEventListener('click', () => toggleZoom());

/* ---------- Lightbox ---------- */
function showImage(index) {
  const list = visibleItems();
  if (!list.length) return;
  currentIndex = (index + list.length) % list.length;
  const img = list[currentIndex].querySelector('img');
  resetZoom();
  lbImg.src = img.src.replace('/800/600', '/1400/1000');
  lbImg.alt = img.alt;
  lbCaption.textContent = img.alt + '  (' + (currentIndex + 1) + '/' + list.length + ')';
}

function openLightbox(item) {
  lastFocused = document.activeElement;
  showImage(visibleItems().indexOf(item));
  lightbox.hidden = false;
  document.body.style.overflow = 'hidden';
  $('lbClose').focus();
}

function closeLightbox() {
  stopSlideshow();
  resetZoom();
  if (document.fullscreenElement) document.exitFullscreen();
  lightbox.hidden = true;
  document.body.style.overflow = '';
  lbImg.removeAttribute('src');
  if (lastFocused) lastFocused.focus();
}

gallery.addEventListener('click', e => {
  const item = e.target.closest('.item');
  if (item) openLightbox(item);
});
gallery.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') {
    const item = e.target.closest('.item');
    if (item) { e.preventDefault(); openLightbox(item); }
  }
});

$('lbClose').addEventListener('click', closeLightbox);
$('lbPrev').addEventListener('click', () => showImage(currentIndex - 1));
$('lbNext').addEventListener('click', () => showImage(currentIndex + 1));
lightbox.addEventListener('click', e => { if (e.target === lightbox) closeLightbox(); });

/* ---------- Slideshow ---------- */
function startSlideshow() {
  slideTimer = setInterval(() => showImage(currentIndex + 1), 3000);
  playBtn.textContent = '⏸';
  playBtn.setAttribute('aria-label', 'Pause slideshow');
}
function stopSlideshow() {
  clearInterval(slideTimer);
  slideTimer = null;
  playBtn.textContent = '▶';
  playBtn.setAttribute('aria-label', 'Start slideshow');
}
playBtn.addEventListener('click', () => (slideTimer ? stopSlideshow() : startSlideshow()));

/* ---------- Download ---------- */
$('lbDownload').addEventListener('click', async () => {
  const url = lbImg.src;
  if (!url) return;
  const baseName = (lbImg.alt || 'image').replace(/[^\w\-]+/g, '_');
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const ext = (blob.type.split('/')[1] || 'jpg').split('+')[0];
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = baseName + '.' + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch (err) {
    window.open(url, '_blank');
  }
});

/* ---------- Fullscreen ---------- */
$('lbFull').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (lightbox.requestFullscreen) lightbox.requestFullscreen();
});

/* ---------- Keyboard ---------- */
document.addEventListener('keydown', e => {
  if (lightbox.hidden) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') showImage(currentIndex - 1);
  if (e.key === 'ArrowRight') showImage(currentIndex + 1);
});

/* ---------- Touch swipe ---------- */
let touchStartX = 0;
lightbox.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
lightbox.addEventListener('touchend', e => {
  if (zoomed) return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  if (Math.abs(dx) > 50) showImage(currentIndex + (dx < 0 ? 1 : -1));
}, { passive: true });