import { initializeContactForm } from './contact-form.js?v=20260907-19';
import { initializeSite } from './site.js?v=20260908-33';
import { initializeWorksShowcase } from './works-showcase.js?v=20260907-4';
import { initializeModalPhotoStacks } from './photo-stack.js?v=20261213-4';
import { initializeDigitalTwin } from './digital-twin.js?v=20260910-readme';
import { initializeHeroGlobe } from './hero-globe.js?v=20260908-38';

const partialNames = ['header', 'about', 'portfolio', 'testimonials', 'contact', 'footer', 'digital-twin'];
const PARTIAL_REVISION = '20261213-11';

function createHomeAboutScene() {
  const home = document.querySelector('#home');
  const about = document.querySelector('#about');
  const backdrop = home?.querySelector('.home-about-backdrop');
  const monogram = home?.querySelector('.home-monogram');
  const navigation = home?.querySelector('#nav-wrap');

  if (!home || !about || !backdrop || !monogram || !navigation) return;

  const scene = document.createElement('div');
  scene.className = 'home-about-scene';
  home.before(monogram, navigation);
  home.before(scene);
  scene.append(backdrop, home, about);
}

async function loadPartial(name) {
  const url = new URL(`../partials/${name}.html`, import.meta.url);
  url.searchParams.set('v', PARTIAL_REVISION);
  const response = await fetch(url, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error(`Unable to load ${url.pathname} (${response.status})`);
  }

  return response.text();
}

async function start() {
  const mountPoint = document.querySelector('#site-content');

  try {
    const partials = await Promise.all(partialNames.map(loadPartial));
    mountPoint.replaceChildren();
    mountPoint.insertAdjacentHTML('beforeend', partials.join('\n'));
    createHomeAboutScene();

    initializeContactForm();
    initializeWorksShowcase();
    initializeSite(window.jQuery);
    initializeModalPhotoStacks();
    initializeHeroGlobe();
    await initializeDigitalTwin();
  } catch (error) {
    console.error(error);
    mountPoint.innerHTML = '<p class="site-load-error" role="alert">The site could not be loaded. Please refresh the page.</p>';
  }
}

start();
