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
};

// GIFs over roughly 5 MB. These load only when they are next up.
const HEAVY_PHOTOS = new Set([
  'modals/m-PID.gif',
  'modals/m-FPGA.gif',
  'modals/frame.gif',
  'modals/m-ARSL.gif',
]);

const AUTO_PLAY_MS = 4000;
const MANUAL_PAUSE_MS = 6000;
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
  if (!image || image.src) return;
  image.addEventListener('load', () => image.classList.add('is-loaded'), { once: true });
  image.src = image.dataset.src;
  if (image.complete && image.naturalWidth > 0) image.classList.add('is-loaded');
}

function buildModalStack(modal, media, photos) {
  const count = photos.length;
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

  const cards = photos.map((photo, index) => {
    const card = document.createElement('div');
    card.className = 'photo-stack__card';
    const cardImage = document.createElement('img');
    cardImage.alt = index === 0 ? (originalImage?.alt ?? '') : '';
    cardImage.draggable = false;
    cardImage.dataset.src = PHOTO_BASE + photo;
    if (/\.gif$/i.test(photo)) cardImage.classList.add('is-gif');
    if (HEAVY_PHOTOS.has(photo)) card.dataset.heavy = 'true';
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
  const dotEls = photos.map(() => {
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
  let manualPauseUntil = 0;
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

  function flip(step, throwDirection) {
    if (animating || count < 2) return;
    animating = true;
    const top = cards[index];
    top.style.transition = `transform ${flipMs() + 80}ms cubic-bezier(0.3, 0.7, 0.4, 1), opacity ${flipMs() + 80}ms ease`;
    top.style.transform = `translate(${throwDirection * 115}%, -4%) rotate(${throwDirection * 14}deg)`;
    top.style.opacity = '0';
    window.setTimeout(() => {
      index = (index + step + count) % count;
      layout(true);
      animating = false;
    }, flipMs());
  }

  function manualFlip(step, throwDirection) {
    manualPauseUntil = Date.now() + MANUAL_PAUSE_MS;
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
    manualPauseUntil = Date.now() + MANUAL_PAUSE_MS;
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
          // Restart the idle clock on open so the first photo gets a
          // full interval before auto-play flips it away.
          manualPauseUntil = Math.max(manualPauseUntil, Date.now() + AUTO_PLAY_MS);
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
        Date.now() > manualPauseUntil
      ) {
        flip(1, -1);
      }
    }, AUTO_PLAY_MS);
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
