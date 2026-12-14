// iMessage-style photo stacks inside the project details modal.
//
// The front landing cards stay exactly as they were. When a project
// case-study modal opens, its image area becomes a flippable stack of
// that project's photos: drag or click to flip, hover arrows on PC,
// arrow keys while the modal is open, and gentle auto-play while the
// modal is open and the stack is on screen.
//
// Stacks are built once at startup inside each (hidden) modal.
// Magnific Popup moves the modal element into the popup on open and
// back on close, so an IntersectionObserver cleanly tracks open/close:
// auto-play only runs while the stack is actually visible, and
// reopening never duplicates listeners or chrome.
//
// Photos are keyed by modal id. Stills come first and GIFs last.
// Very heavy GIFs are flagged so they only download when they are
// about to be shown, instead of on page load.
//
// Some GIFs are not animations but slideshows: a few still scenes
// held for seconds each. Those are split into their individual
// scenes as separate stack photos, extracted in the browser from
// the GIF file itself (the frame counts below were verified
// against the files). True animation/video GIFs stay as GIFs,
// and auto-play waits for one full loop before flipping away
// from one. Backward flips bring the previous card in on top
// instead of throwing the current card out over the next one.

const PHOTO_BASE = 'assets/images/portfolio/';

const PROJECT_PHOTOS = {
  'modal-18': ['EY.jpg', 'modals/EY (1).jpg'],
  'modal-19': ['ey-building-card-zoom.jpg', 'modals/EY (1).jpg'],
  'modal-14': [
    'american-water-reference-card.jpg',
    'americanWater1.jpg',
    'modals/m-americanwater.jpg',
    'americanWater.jpg',
  ],
  'modal-02': ['ellenby-building.jpg', 'Ellenby.jpg', 'modals/m-Ellenby.gif'],
  'modal-01': ['PID.gif', 'modals/m-PID.gif'],
  'modal-03': ['1st Scratch Competition Robot.jpg', 'modals/m-Sumo.gif', 'Sumo.gif'],
  'modal-05': ['Equalizer.jpg', 'modals/m-Equalizer.JPG'],
  'modal-17': ['frame.gif', 'modals/frame.gif'],
  'modal-13': ['memristor.jpg', 'modals/m-memristor.gif'],
  'modal-08': ['FPGA.jpg', 'modals/m-FPGA.gif'],
  'modal-10': ['bike.jpg', 'bike1.jpg', 'bike2.jpg', 'modals/m-bike.gif'],
  'modal-11': ['Emblem.JPG', 'modals/m-Emblem.gif'],
  'modal-07': ['ARSL.gif', 'modals/m-ARSL.gif'],
  'modal-09': ['signal.jpg', 'modals/m-signals.gif'],
  'modal-15': ['pothole.JPG', 'modals/m-pothole.gif'],
  'modal-16': ['alhzeimer.png', 'modals/m-alhzeimer.gif'],
  'modal-04': ['3dPart.jpg', 'modals/m-3dPart.gif'],
  'modal-06': ['ROV.jpg', 'modals/m-ROV.gif'],
  // Rowan VR internship: no local photos, so these hotlink Rowan's
  // and Unity's own published images (absolute URLs skip PHOTO_BASE).
  'modal-20': [
    {
      src: 'https://today.rowan.edu/news/2023/09/images/mavrc_72.jpg',
      alt: 'Rowan University 10-sided VR CAVE system showing an immersive simulation',
    },
    {
      src: 'https://research.rowan.edu/_images/thecave.jpg',
      alt: 'Researcher inside Rowan University VR CAVE interacting with a 3D anatomical model',
    },
    {
      src: 'https://engineering.rowan.edu/_images/mavrc/banners/facilities-banner.jpg',
      alt: 'Rowan University virtual reality center curved display with a 3D anatomical visualization',
    },
    {
      src: 'https://cdn.sanity.io/images/fuvbjjlp/production/3ceae824928fcbff6348954ca585538d6544aa46-1925x1080.png?w=1080',
      alt: 'Unity VR development: motion controllers in a virtual scene',
    },
    {
      src: 'https://cdn.sanity.io/images/fuvbjjlp/production/ce326542a185f68c018c3a13f4b9bb07d0144c9c-1080x608.jpg',
      alt: 'Unity XR interaction demo with virtual hands manipulating objects',
    },
  ],
};

// GIFs over roughly 5 MB. These load only when they are next up.
const HEAVY_PHOTOS = new Set([
  'modals/m-PID.gif',
  'modals/m-FPGA.gif',
  'modals/frame.gif',
  'modals/m-ARSL.gif',
]);

// Slideshow GIFs and their scene counts. Each scene becomes its
// own stack photo. Animation GIFs (m-PID, m-FPGA, modals/frame,
// m-ARSL, m-bike) are not listed and play as GIFs.
const SLIDESHOW_GIFS = {
  'PID.gif': 4,
  'Sumo.gif': 4,
  'frame.gif': 2,
  'ARSL.gif': 2,
  'modals/m-Ellenby.gif': 5,
  'modals/m-Sumo.gif': 6,
  'modals/m-memristor.gif': 5,
  'modals/m-Emblem.gif': 6,
  'modals/m-signals.gif': 8,
  'modals/m-pothole.gif': 4,
  'modals/m-alhzeimer.gif': 3,
  'modals/m-3dPart.gif': 8,
  'modals/m-ROV.gif': 3,
};

const AUTO_PLAY_MS = 2500;
const MANUAL_PAUSE_MS = 1500;
const OPEN_DELAY_MS = 1200;
const IDLE_TICK_MS = 250;
const GRID_ICON =
  '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
  '<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/>' +
  '<rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>';
const CHEVRON_LEFT =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M15 5l-7 7 7 7"/></svg>';
const CHEVRON_RIGHT =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M9 5l7 7-7 7"/></svg>';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function loadPhoto(card) {
  const image = card.querySelector('img');
  if (!image || image.src || !image.dataset.src) return;
  image.addEventListener('load', () => image.classList.add('is-loaded'), { once: true });
  image.src = image.dataset.src;
  if (image.complete && image.naturalWidth > 0) image.classList.add('is-loaded');
}

// Minimal GIF frame extractor: returns composited RGBA frames.
// Handles global/local palettes, transparency, interlacing, and
// disposal methods 0-3. Used to split slideshow GIFs (a few still
// scenes held for seconds each) into separate stack photos.
function extractGifFrames(buffer) {
  const bytes = new Uint8Array(buffer);
  let pos = 0;
  const readByte = () => bytes[pos++];
  const readShort = () => bytes[pos++] | (bytes[pos++] << 8);
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  if (header !== 'GIF87a' && header !== 'GIF89a') throw new Error('Not a GIF');
  pos = 6;
  const width = readShort();
  const height = readShort();
  const packed = readByte();
  readByte(); // background color index
  readByte(); // aspect ratio
  const readPalette = (size) => {
    const palette = [];
    for (let i = 0; i < size; i++) palette.push([readByte(), readByte(), readByte()]);
    return palette;
  };
  const globalPalette = packed & 0x80 ? readPalette(2 << (packed & 0x07)) : null;

  const skipSubBlocks = () => {
    let size = readByte();
    while (size) {
      pos += size;
      size = readByte();
    }
  };

  const decodeLzw = (minCodeSize, data) => {
    const clearCode = 1 << minCodeSize;
    const endCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let dictionary = [];
    const resetDictionary = () => {
      dictionary = [];
      for (let i = 0; i < clearCode; i++) dictionary.push([i]);
      dictionary.push(null, null); // clear + end
      codeSize = minCodeSize + 1;
    };
    resetDictionary();
    const output = [];
    let bitBuffer = 0;
    let bitCount = 0;
    let dataPos = 0;
    let previous = null;
    while (dataPos < data.length || bitCount >= codeSize) {
      while (bitCount < codeSize && dataPos < data.length) {
        bitBuffer |= data[dataPos++] << bitCount;
        bitCount += 8;
      }
      if (bitCount < codeSize) break;
      const code = bitBuffer & ((1 << codeSize) - 1);
      bitBuffer >>= codeSize;
      bitCount -= codeSize;
      if (code === clearCode) {
        resetDictionary();
        previous = null;
        continue;
      }
      if (code === endCode) break;
      let entry;
      if (dictionary[code]) {
        entry = dictionary[code];
      } else if (previous) {
        entry = previous.concat(previous[0]);
      } else {
        break;
      }
      for (const pixel of entry) output.push(pixel);
      if (previous) {
        dictionary.push(previous.concat(entry[0]));
        if (dictionary.length === (1 << codeSize) && codeSize < 12) codeSize++;
      }
      previous = entry;
    }
    return output;
  };

  const frames = [];
  const canvas = new Uint8ClampedArray(width * height * 4);
  let disposal = 0;
  let transparentIndex = -1;
  let previousCanvas = null;

  while (pos < bytes.length) {
    const marker = readByte();
    if (marker === 0x3b) break; // trailer
    if (marker === 0x21) {
      const label = readByte();
      if (label === 0xf9) {
        const blockSize = readByte();
        const gcePacked = readByte();
        disposal = (gcePacked >> 2) & 0x07;
        readShort(); // delay
        const transIndex = readByte();
        transparentIndex = gcePacked & 0x01 ? transIndex : -1;
        pos += blockSize - 4;
        readByte(); // terminator
      } else {
        skipSubBlocks();
      }
      continue;
    }
    if (marker !== 0x2c) throw new Error('Unexpected GIF block');
    const left = readShort();
    const top = readShort();
    const frameWidth = readShort();
    const frameHeight = readShort();
    const imagePacked = readByte();
    const palette = imagePacked & 0x80 ? readPalette(2 << (imagePacked & 0x07)) : globalPalette;
    const interlaced = Boolean(imagePacked & 0x40);
    const minCodeSize = readByte();
    const chunks = [];
    let chunkSize = readByte();
    while (chunkSize) {
      chunks.push(bytes.subarray(pos, pos + chunkSize));
      pos += chunkSize;
      chunkSize = readByte();
    }
    const data = new Uint8Array(chunks.reduce((sum, c) => sum + c.length, 0));
    let offset = 0;
    for (const chunk of chunks) {
      data.set(chunk, offset);
      offset += chunk.length;
    }
    const indices = decodeLzw(minCodeSize, data);

    if (disposal === 3) previousCanvas = new Uint8ClampedArray(canvas);
    const rowOrder = [];
    if (interlaced) {
      for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) {
        for (let y = start; y < frameHeight; y += step) rowOrder.push(y);
      }
    } else {
      for (let y = 0; y < frameHeight; y++) rowOrder.push(y);
    }
    rowOrder.forEach((y, rowIndex) => {
      for (let x = 0; x < frameWidth; x++) {
        const colorIndex = indices[rowIndex * frameWidth + x];
        if (colorIndex === undefined || colorIndex === transparentIndex) continue;
        const color = palette[colorIndex];
        if (!color) continue;
        const target = ((top + y) * width + left + x) * 4;
        canvas[target] = color[0];
        canvas[target + 1] = color[1];
        canvas[target + 2] = color[2];
        canvas[target + 3] = 255;
      }
    });
    frames.push(new Uint8ClampedArray(canvas));
    if (disposal === 2) {
      for (let y = 0; y < frameHeight; y++) {
        for (let x = 0; x < frameWidth; x++) {
          const target = ((top + y) * width + left + x) * 4;
          canvas[target + 3] = 0;
        }
      }
    } else if (disposal === 3 && previousCanvas) {
      canvas.set(previousCanvas);
    }
    disposal = 0;
    transparentIndex = -1;
  }
  return { width, height, frames };
}

// Loop duration of an animation GIF: sum of its frame delays.
// Scans block headers only (no LZW decode), so even the 47 MB
// m-PID.gif parses quickly once cached. Delays are hundredths of
// a second; browsers clamp 0-1 to 100 ms, mirrored here.
// [gif-loop-parser]
function gifLoopMs(buffer) {
  const bytes = new Uint8Array(buffer);
  let pos = 0;
  const readByte = () => bytes[pos++];
  const readShort = () => bytes[pos++] | (bytes[pos++] << 8);
  const header = String.fromCharCode(...bytes.subarray(0, 6));
  if (header !== 'GIF87a' && header !== 'GIF89a') throw new Error('Not a GIF');
  pos = 6;
  readShort(); // width
  readShort(); // height
  const packed = readByte();
  readByte(); // background color index
  readByte(); // aspect ratio
  if (packed & 0x80) pos += 3 * (2 << (packed & 0x07)); // global palette
  const skipSubBlocks = () => {
    let size = readByte();
    while (size) {
      pos += size;
      size = readByte();
    }
  };
  let totalHundredths = 0;
  let pendingDelay = 0;
  let frames = 0;
  while (pos < bytes.length) {
    const marker = readByte();
    if (marker === 0x3b) break; // trailer
    if (marker === 0x21) {
      const label = readByte();
      if (label === 0xf9) {
        const blockSize = readByte();
        readByte(); // packed fields
        pendingDelay = readShort();
        pos += blockSize - 3;
        readByte(); // terminator
      } else {
        skipSubBlocks();
      }
      continue;
    }
    if (marker !== 0x2c) throw new Error('Unexpected GIF block');
    pos += 8; // left, top, width, height
    const imagePacked = readByte();
    if (imagePacked & 0x80) pos += 3 * (2 << (imagePacked & 0x07)); // local palette
    readByte(); // LZW minimum code size
    skipSubBlocks(); // image data
    totalHundredths += pendingDelay < 2 ? 10 : pendingDelay;
    pendingDelay = 0;
    frames++;
  }
  if (!frames) throw new Error('No GIF frames');
  return totalHundredths * 10;
}
// [/gif-loop-parser]

// Verified loop durations, used only if fetching/parsing a GIF
// fails at runtime.
const GIF_LOOP_FALLBACK_MS = {
  'modals/m-PID.gif': 18000,
  'modals/m-FPGA.gif': 20000,
  'modals/frame.gif': 12100,
  'modals/m-ARSL.gif': 16010,
  'modals/m-bike.gif': 12900,
};

// Loop durations cached by GIF path. Fetched lazily, only once
// an animation GIF is on top and loaded (so the fetch hits the
// browser cache instead of competing with the <img> download).
const gifLoopCache = new Map();

function loadGifLoopMs(path) {
  if (!gifLoopCache.has(path)) {
    const duration = fetch(PHOTO_BASE + path)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then((buffer) => gifLoopMs(buffer))
      .catch(() => GIF_LOOP_FALLBACK_MS[path] ?? null);
    gifLoopCache.set(path, duration);
  }
  return gifLoopCache.get(path);
}

// Extracted slideshow scenes, cached by GIF path. Each scene is a
// blob URL ready to drop into a card <img>.
const slideshowCache = new Map();

function loadSlideshowScenes(path) {
  if (!slideshowCache.has(path)) {
    const scenes = fetch(PHOTO_BASE + path)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.arrayBuffer();
      })
      .then(
        (buffer) =>
          new Promise((resolve) => {
            // Decoding takes a few hundred ms; let the modal finish
            // opening before doing it on the main thread.
            window.setTimeout(() => {
              try {
                const { width, height, frames } = extractGifFrames(buffer);
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const context = canvas.getContext('2d');
                const urls = frames.map((frame) => {
                  context.putImageData(new ImageData(frame, width, height), 0, 0);
                  return canvas.toDataURL('image/png');
                });
                resolve(urls);
              } catch {
                resolve(null);
              }
            }, 60);
          }),
      )
      .catch(() => null);
    slideshowCache.set(path, scenes);
  }
  return slideshowCache.get(path);
}

// Fill slideshow scene cards once their GIF has been split. If
// extraction fails, fall back to showing the GIF itself on the
// first scene card.
function loadSlideshowCards(cards) {
  const pending = cards.filter(
    (card) => card.dataset.slideshow && !card.querySelector('img').src,
  );
  const paths = [...new Set(pending.map((card) => card.dataset.slideshow))];
  paths.forEach((path) => {
    loadSlideshowScenes(path).then((urls) => {
      pending
        .filter((card) => card.dataset.slideshow === path)
        .forEach((card) => {
          const image = card.querySelector('img');
          const scene = Number(card.dataset.scene);
          const url = urls?.[scene] ?? (scene === 0 ? PHOTO_BASE + path : null);
          if (!url || image.src) return;
          image.addEventListener('load', () => image.classList.add('is-loaded'), {
            once: true,
          });
          image.src = url;
          if (image.complete && image.naturalWidth > 0) image.classList.add('is-loaded');
        });
    });
  });
}

function buildModalStack(modal, media, photos) {
  // Slideshow GIFs expand into one card per scene. Entries are local
  // paths, or { src, alt } objects for hotlinked absolute URLs.
  const entries = photos.flatMap((photo) => {
    const path = typeof photo === 'string' ? photo : photo.src;
    const alt = typeof photo === 'string' ? '' : (photo.alt ?? '');
    const scenes = SLIDESHOW_GIFS[path];
    if (!scenes) return [{ photo: path, alt }];
    return Array.from({ length: scenes }, (_, scene) => ({ photo: path, alt, scene }));
  });
  const count = entries.length;
  const originalImage = media.querySelector('.popup-modal__image');

  const wrap = document.createElement('div');
  wrap.className = 'photo-stack-wrap';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'group');
  wrap.setAttribute(
    'aria-label',
    `${count} project photos. Drag, click, or use arrow keys to flip.`,
  );

  const stack = document.createElement('div');
  stack.className = 'photo-stack';
  wrap.append(stack);

  const cards = entries.map((entry, index) => {
    const card = document.createElement('div');
    card.className = 'photo-stack__card';
    const cardImage = document.createElement('img');
    cardImage.alt = entry.alt || (index === 0 ? (originalImage?.alt ?? '') : '');
    cardImage.draggable = false;
    if (entry.scene === undefined) {
      cardImage.dataset.src = /^https?:\/\//.test(entry.photo)
        ? entry.photo
        : PHOTO_BASE + entry.photo;
      if (HEAVY_PHOTOS.has(entry.photo)) card.dataset.heavy = 'true';
    } else {
      // Scene extracted from a slideshow GIF on first open.
      card.dataset.slideshow = entry.photo;
      card.dataset.scene = String(entry.scene);
    }
    if (/\.gif$/i.test(entry.photo)) cardImage.classList.add('is-gif');
    // Animation GIFs (not slideshow scenes): auto-play waits for
    // one full loop before flipping away from these.
    if (entry.scene === undefined && /\.gif$/i.test(entry.photo)) {
      card.dataset.animation = entry.photo;
    }
    card.append(cardImage);
    stack.append(card);
    return card;
  });

  const countChip = document.createElement('span');
  countChip.className = 'photo-stack__chip photo-stack__count';
  countChip.innerHTML = `${GRID_ICON}<span>${count} Photos</span>`;

  const statusChip = document.createElement('span');
  statusChip.className = 'photo-stack__chip photo-stack__status';
  const dots = document.createElement('span');
  dots.className = 'photo-stack__dots';
  const dotEls = entries.map(() => {
    const dot = document.createElement('span');
    dot.className = 'photo-stack__dot';
    dots.append(dot);
    return dot;
  });
  const counter = document.createElement('span');
  statusChip.append(dots, counter);

  const prevButton = document.createElement('button');
  prevButton.type = 'button';
  prevButton.className = 'photo-stack__arrow photo-stack__arrow--prev';
  prevButton.setAttribute('aria-label', 'Previous photo');
  prevButton.innerHTML = CHEVRON_LEFT;

  const nextButton = document.createElement('button');
  nextButton.type = 'button';
  nextButton.className = 'photo-stack__arrow photo-stack__arrow--next';
  nextButton.setAttribute('aria-label', 'Next photo');
  nextButton.innerHTML = CHEVRON_RIGHT;

  wrap.append(countChip, statusChip, prevButton, nextButton);

  // Replace the single modal image (and its blurred backdrop) with the
  // stack, keeping the media area's existing size.
  media.replaceChildren(wrap);
  media.classList.add('has-photo-stack');

  let index = 0;
  let animating = false;
  let hovering = false;
  let focusWithin = false;
  let visible = false;
  let nextAutoAt = 0;
  const flipMs = () => (reducedMotion.matches ? 0 : 300);

  function layout(animate = true) {
    cards.forEach((card, cardIndex) => {
      const pos = (cardIndex - index + count) % count;
      card.style.transition = animate
        ? 'transform 450ms cubic-bezier(0.22, 0.9, 0.3, 1), opacity 450ms ease'
        : 'none';
      card.style.zIndex = String(count - pos);
      if (pos === 0) {
        card.style.transform = 'translate(0, 0) rotate(0deg) scale(1)';
        card.style.opacity = '1';
      } else if (pos === 1) {
        card.style.transform = 'translate(10px, 6px) rotate(2.2deg) scale(0.97)';
        card.style.opacity = '1';
      } else if (pos === 2) {
        card.style.transform = 'translate(-10px, 10px) rotate(-2.6deg) scale(0.94)';
        card.style.opacity = '1';
      } else {
        card.style.transform = 'translate(0, 14px) rotate(1deg) scale(0.91)';
        card.style.opacity = '0';
      }
      // Heavy GIFs start downloading only when they are on top or next up.
      if (pos <= 1 && card.dataset.heavy) loadPhoto(card);
    });
    dotEls.forEach((dot, dotIndex) => dot.classList.toggle('is-active', dotIndex === index));
    counter.textContent = `${index + 1} of ${count}`;
  }

  // When the top card is an animation GIF, auto-play must not
  // flip away before one full loop has played. topLoop tracks
  // that card: when its loop approximately started (laid out on
  // top and loaded) and the loop duration once known
  // (undefined = still determining, null = unknown/failed).
  let topLoop = { card: null, startedAt: 0, durationMs: null };

  function extendAutoForLoop() {
    if (topLoop.startedAt && topLoop.durationMs) {
      nextAutoAt = Math.max(nextAutoAt, topLoop.startedAt + topLoop.durationMs);
    }
  }

  function noteTopCard() {
    const card = cards[index];
    const path = card.dataset.animation;
    topLoop = { card, startedAt: 0, durationMs: path ? undefined : null };
    if (!path) return;
    loadPhoto(card);
    const image = card.querySelector('img');
    const begin = () => {
      if (topLoop.card !== card || topLoop.startedAt) return;
      topLoop.startedAt = Date.now();
      loadGifLoopMs(path).then((durationMs) => {
        if (topLoop.card !== card) return;
        topLoop.durationMs = durationMs;
        extendAutoForLoop();
      });
    };
    if (image.complete && image.naturalWidth > 0) {
      begin();
    } else {
      image.addEventListener('load', begin, { once: true });
      image.addEventListener(
        'error',
        () => {
          if (topLoop.card === card) topLoop.durationMs = null;
        },
        { once: true },
      );
    }
  }

  function flip(step, throwDirection) {
    if (animating || count < 2) return;
    animating = true;
    if (step < 0) {
      // Backward: the previous card comes in on top from the
      // left (the reverse of the forward throw), over a stack
      // already laid out behind it. Throwing the current card
      // out would reveal the next card while showing the
      // previous one, which reads backwards.
      index = (index + step + count) % count;
      layout(true);
      const incoming = cards[index];
      incoming.style.transition = 'none';
      incoming.style.zIndex = String(count + 1);
      incoming.style.transform = 'translate(-115%, -4%) rotate(-14deg)';
      incoming.style.opacity = '1';
      void incoming.offsetWidth; // commit the off-stack start
      incoming.style.transition = `transform ${flipMs() + 80}ms cubic-bezier(0.3, 0.7, 0.4, 1), opacity ${flipMs() + 80}ms ease`;
      incoming.style.transform = 'translate(0, 0) rotate(0deg) scale(1)';
      window.setTimeout(() => {
        layout(true);
        animating = false;
        noteTopCard();
        extendAutoForLoop();
      }, flipMs());
      return;
    }
    const top = cards[index];
    top.style.transition = `transform ${flipMs() + 80}ms cubic-bezier(0.3, 0.7, 0.4, 1), opacity ${flipMs() + 80}ms ease`;
    top.style.transform = `translate(${throwDirection * 115}%, -4%) rotate(${throwDirection * 14}deg)`;
    top.style.opacity = '0';
    window.setTimeout(() => {
      index = (index + step + count) % count;
      layout(true);
      animating = false;
      noteTopCard();
      extendAutoForLoop();
    }, flipMs());
  }

  function manualFlip(step, throwDirection) {
    nextAutoAt = Date.now() + MANUAL_PAUSE_MS;
    flip(step, throwDirection);
  }

  // Drag or click on the stack flips through the photos.
  let dragStartX = null;
  let dragX = 0;
  let dragMoved = false;

  stack.addEventListener('pointerdown', (event) => {
    dragStartX = event.clientX;
    dragX = 0;
    dragMoved = false;
    stack.setPointerCapture(event.pointerId);
    cards[index].style.transition = 'none';
    nextAutoAt = Date.now() + MANUAL_PAUSE_MS;
  });
  stack.addEventListener('pointermove', (event) => {
    if (dragStartX === null) return;
    dragX = event.clientX - dragStartX;
    if (Math.abs(dragX) > 6) dragMoved = true;
    cards[index].style.transform = `translate(${dragX}px, 0) rotate(${dragX / 18}deg)`;
  });
  const endDrag = () => {
    if (dragStartX === null) return;
    const dx = dragX;
    dragStartX = null;
    if (Math.abs(dx) > 50) manualFlip(dx < 0 ? 1 : -1, dx < 0 ? -1 : 1);
    else if (!dragMoved) manualFlip(1, -1);
    else layout(true);
  };
  stack.addEventListener('pointerup', endDrag);
  stack.addEventListener('pointercancel', endDrag);

  prevButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    manualFlip(-1, 1);
  });
  nextButton.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    manualFlip(1, -1);
  });

  // Arrow keys flip while this modal is open. The visible flag (from
  // the IntersectionObserver below) is only true while Magnific Popup
  // is showing this modal, so closed modals never intercept keys and
  // Escape/backdrop close behavior is untouched.
  document.addEventListener('keydown', (event) => {
    if (!visible) return;
    if (event.target.closest('input, textarea, select')) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      manualFlip(1, -1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      manualFlip(-1, 1);
    }
  });

  wrap.addEventListener('mouseenter', () => {
    hovering = true;
  });
  wrap.addEventListener('mouseleave', () => {
    hovering = false;
  });
  wrap.addEventListener('focusin', () => {
    focusWithin = true;
  });
  wrap.addEventListener('focusout', () => {
    focusWithin = false;
  });

  layout(false);

  // Visibility doubles as modal open/close detection: the hidden
  // modal (mfp-hide) never intersects; the open popup does. Loading
  // of the non-heavy photos also waits until first open.
  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        visible = entry.isIntersecting;
        if (visible) {
          cards.forEach((card) => {
            if (!card.dataset.heavy) loadPhoto(card);
          });
          loadPhoto(cards[index]);
          loadSlideshowCards(cards);
          // First auto-flip comes quickly after open, unless the
          // top card is an animation GIF still in its first loop.
          nextAutoAt = Date.now() + OPEN_DELAY_MS;
          noteTopCard();
          extendAutoForLoop();
        }
      });
    },
    { threshold: 0.35 },
  );
  visibilityObserver.observe(wrap);

  // Idle auto-play only while the modal is open and the stack is on
  // screen; never for reduced-motion visitors. Closing the modal
  // flips `visible` to false, which stops auto-play immediately.
  if (!reducedMotion.matches && count > 1) {
    window.setInterval(() => {
      if (
        visible &&
        !hovering &&
        !focusWithin &&
        dragStartX === null &&
        !document.hidden &&
        Date.now() >= nextAutoAt
      ) {
        // Never auto-flip away from an animation GIF before one
        // full loop: wait while its duration is still being
        // determined, and until the loop end once known. Manual
        // flips are unaffected.
        if (topLoop.card === cards[index] && cards[index].dataset.animation) {
          if (topLoop.durationMs === undefined) return;
          if (
            topLoop.durationMs &&
            topLoop.startedAt &&
            Date.now() < topLoop.startedAt + topLoop.durationMs
          ) {
            nextAutoAt = topLoop.startedAt + topLoop.durationMs;
            return;
          }
        }
        nextAutoAt = Date.now() + AUTO_PLAY_MS;
        flip(1, -1);
      }
    }, IDLE_TICK_MS);
  }
}

export function initializeModalPhotoStacks() {
  document.querySelectorAll('.works-modals .popup-modal').forEach((modal) => {
    const photos = PROJECT_PHOTOS[modal.id];
    if (!photos || photos.length < 2) return;
    const media = modal.querySelector('.popup-modal__media');
    if (!media) return;
    buildModalStack(modal, media, photos);
  });
}
