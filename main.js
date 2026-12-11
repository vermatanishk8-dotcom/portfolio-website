/**
 * Ultra-Smooth Scroll-Based Frame Animation
 * Features:
 * - High-DPI canvas rendering (Retina support)
 * - Linear Interpolation (LERP) easing for buttery-smooth scrubbing
 * - Progressive image preloading with immediate first-frame display
 * - Responsive aspect-ratio cover sizing
 * - Smart fallback to nearest loaded frame during quick scrolls
 */

(function () {
  const CONFIG = {
    totalFrames: 209,
    basePath: './video_frames_30fps/', // Frames folder path
    prefix: 'frame_',
    ext: '.png',
    digits: 4,
    lerpFactor: 0.08, // Buttery smooth momentum factor
  };

  const canvas = document.getElementById('scroll-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const loader = document.getElementById('loader');
  const loaderBar = document.getElementById('loader-bar');
  const loaderText = document.getElementById('loader-text');

  const images = new Array(CONFIG.totalFrames);
  const loadedStatus = new Array(CONFIG.totalFrames).fill(false);

  let loadedCount = 0;
  let targetProgress = 0;
  let currentProgress = 0;
  let lastDrawnFrameIndex = -1;
  let isFirstFrameReady = false;

  // Format frame filename: frame_0001.png
  function getFramePath(index) {
    const frameNum = String(index + 1).padStart(CONFIG.digits, '0');
    return `${CONFIG.basePath}${CONFIG.prefix}${frameNum}${CONFIG.ext}`;
  }

  // Resize canvas for device pixel ratio and screen size
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      if (lastDrawnFrameIndex >= 0) {
        drawFrame(lastDrawnFrameIndex, true);
      }
    }
  }

  // Draw frame on canvas with 'cover' aspect ratio
  function drawFrame(frameIndex, forceRedraw = false) {
    if (frameIndex === lastDrawnFrameIndex && !forceRedraw) return;

    // Find requested or nearest loaded image
    let imgToDraw = images[frameIndex];
    if (!loadedStatus[frameIndex]) {
      let closest = -1;
      let minDiff = Infinity;
      for (let i = 0; i < CONFIG.totalFrames; i++) {
        if (loadedStatus[i]) {
          const diff = Math.abs(i - frameIndex);
          if (diff < minDiff) {
            minDiff = diff;
            closest = i;
          }
        }
      }
      if (closest !== -1) {
        imgToDraw = images[closest];
      } else {
        return;
      }
    }

    if (!imgToDraw || !imgToDraw.complete) return;

    const cw = canvas.width;
    const ch = canvas.height;
    const iw = imgToDraw.naturalWidth || 1280;
    const ih = imgToDraw.naturalHeight || 720;

    // Calculate 'cover' scale and offsets
    const scale = Math.max(cw / iw, ch / ih);
    const nw = iw * scale;
    const nh = ih * scale;
    const offsetX = (cw - nw) / 2;
    const offsetY = (ch - nh) / 2;

    ctx.drawImage(imgToDraw, offsetX, offsetY, nw, nh);
    lastDrawnFrameIndex = frameIndex;
  }

  // Update target progress from window scroll position
  function updateScrollProgress() {
    const scrollY = window.pageYOffset || document.documentElement.scrollTop;
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    targetProgress = maxScroll > 0 ? Math.max(0, Math.min(1, scrollY / maxScroll)) : 0;
  }

  // Main render / lerp loop
  function renderLoop() {
    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) < 0.0001) {
      currentProgress = targetProgress;
    } else {
      currentProgress += diff * CONFIG.lerpFactor;
    }

    const targetFrameIndex = Math.min(
      CONFIG.totalFrames - 1,
      Math.max(0, Math.round(currentProgress * (CONFIG.totalFrames - 1)))
    );

    drawFrame(targetFrameIndex);
    requestAnimationFrame(renderLoop);
  }

  // Image preloading
  function preloadImages() {
    // 1. Immediately load frame 0 for instant visual feedback
    const firstImg = new Image();
    images[0] = firstImg;
    firstImg.onload = () => {
      loadedStatus[0] = true;
      loadedCount++;
      isFirstFrameReady = true;
      drawFrame(0, true);
    };
    firstImg.src = getFramePath(0);

    // 2. Preload the remaining frames in background
    for (let i = 1; i < CONFIG.totalFrames; i++) {
      const img = new Image();
      images[i] = img;

      img.onload = () => {
        loadedStatus[i] = true;
        loadedCount++;

        const percent = Math.round((loadedCount / CONFIG.totalFrames) * 100);
        if (loaderBar) loaderBar.style.width = `${percent}%`;
        if (loaderText) loaderText.textContent = `Loading ${percent}%`;

        if (loadedCount >= CONFIG.totalFrames || (loadedCount >= 30 && loader && !loader.classList.contains('loaded'))) {
          if (loadedCount >= CONFIG.totalFrames && loader) {
            loader.classList.add('loaded');
          }
        }
      };

      img.onerror = () => {
        console.warn(`Could not load frame: ${getFramePath(i)}`);
        loadedCount++;
        if (loadedCount >= CONFIG.totalFrames && loader) {
          loader.classList.add('loaded');
        }
      };

      img.src = getFramePath(i);
    }
  }

  // Initialize
  function init() {
    resizeCanvas();
    updateScrollProgress();
    preloadImages();

    window.addEventListener('resize', resizeCanvas, { passive: true });
    window.addEventListener('scroll', updateScrollProgress, { passive: true });

    requestAnimationFrame(renderLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
