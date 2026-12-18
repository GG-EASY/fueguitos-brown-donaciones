const form = document.getElementById('donation-form');
const submitBtn = document.getElementById('submit-btn');
const confirmationPanel = document.getElementById('confirmation-panel');
const confirmName = document.getElementById('confirm-name');
const confirmAmount = document.getElementById('confirm-amount');
const confirmMpLink = document.getElementById('confirm-mp-link');
const resetBtn = document.getElementById('reset-btn');
const amountInputs = form.querySelectorAll('input[name="monto"]');

const DEFAULT_MP_URL =
  'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_plan_id=2c93808492bf1ff80192d3321e64054f';

const getSelectedAmount = () => form.querySelector('input[name="monto"]:checked');

const getSelectedAmountLabel = () => {
  const checked = getSelectedAmount();
  return checked ? checked.dataset.label : '$ 50.000 ARS';
};

const getSelectedAmountUrl = () => {
  const checked = getSelectedAmount();
  return checked?.dataset.url || DEFAULT_MP_URL;
};

const updateSubmitLabel = () => {
  submitBtn.textContent = `Donar ${getSelectedAmountLabel()}`;
};

amountInputs.forEach((radio) => {
  radio.addEventListener('change', updateSubmitLabel);
});
updateSubmitLabel();

// Polite live region for field validation announcements
const announcer = document.createElement('div');
announcer.setAttribute('aria-live', 'polite');
announcer.classList.add('visually-hidden');
document.body.append(announcer);

let announceTimer;
let announcedField;
const flagged = new WeakSet();
const announced = new WeakSet();

const linkError = (el, shown) => {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  else el.removeAttribute('aria-describedby');
};

const spokenText = (node) => {
  const copy = node.cloneNode(true);
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  copy.querySelectorAll('[role="img"][aria-label]').forEach((n) =>
    n.replaceWith(`${n.getAttribute('aria-label')}: `)
  );
  return copy.textContent.replace(/\s+/g, ' ').trim();
};

const announceError = (el) => {
  const error = document.getElementById(el.dataset.error);
  if (!error) return;
  const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
  clearTimeout(announceTimer);
  announcer.textContent = '';
  announcedField = el;
  announceTimer = setTimeout(() => {
    announcer.textContent = label + spokenText(error);
  }, 400);
};

const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
const dirtyFallback = new WeakSet();

const isFieldInvalid = (el) => {
  if (supportsUserInvalid) return el.matches(':user-invalid');
  return dirtyFallback.has(el) && !el.validity.valid;
};

const syncAria = (el, announce = false) => {
  if (!el.matches?.('input[type="text"], input[type="email"]')) return;
  const invalid = isFieldInvalid(el);

  if (!supportsUserInvalid && dirtyFallback.has(el)) {
    el.classList.toggle('user-invalid-fallback', invalid);
    el.classList.toggle('user-valid-fallback', !invalid);
  }

  if (invalid) {
    if (announce && !announced.has(el)) {
      announceError(el);
      announced.add(el);
    }
    el.setAttribute('aria-invalid', 'true');
    linkError(el, true);
    flagged.add(el);
  } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
    el.setAttribute('aria-invalid', 'false');
    linkError(el, false);
    flagged.delete(el);
    announced.delete(el);
    if (announcedField === el) {
      clearTimeout(announceTimer);
      announcer.textContent = '';
    }
  }
};

form.querySelectorAll('input[type="text"], input[type="email"]').forEach((el) => syncAria(el));

form.addEventListener(
  'blur',
  (e) => {
    if (e.target.matches?.('input[type="text"], input[type="email"]')) {
      dirtyFallback.add(e.target);
      syncAria(e.target, true);
    }
  },
  true
);

form.addEventListener('input', (e) => {
  if (e.target.hasAttribute('aria-invalid')) syncAria(e.target);
});

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const textInputs = [...form.querySelectorAll('input[type="text"], input[type="email"]')];
  let firstInvalid = null;

  for (const input of textInputs) {
    dirtyFallback.add(input);
    if (!input.validity.valid) {
      announced.add(input);
      syncAria(input);
      if (!firstInvalid) firstInvalid = input;
    }
  }

  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  const data = new FormData(form);
  const paymentUrl = getSelectedAmountUrl();
  confirmName.textContent = String(data.get('nombre') || '').trim();
  confirmAmount.textContent = getSelectedAmountLabel();
  confirmMpLink.href = paymentUrl;

  // Open the selected Mercado Pago link directly in a new tab
  window.open(paymentUrl, '_blank', 'noopener,noreferrer');

  // Best-effort Netlify Forms submission when hosted on Netlify
  fetch('/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(data).toString(),
  }).catch(() => {});

  form.hidden = true;
  confirmationPanel.hidden = false;
});

resetBtn.addEventListener('click', () => {
  confirmationPanel.hidden = true;
  form.hidden = false;
  form.querySelector('input[name="monto"]:checked')?.focus();
});

// Mobile auto-carousel for .impact-tags (pauses on user interaction / reduced motion)
const impactTags = document.querySelector('.impact-tags');
if (impactTags) {
  const reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  let resumeTimer;

  const pauseCarousel = () => {
    clearTimeout(resumeTimer);
    paused = true;
  };
  const scheduleResume = (delay = 2500) => {
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      paused = false;
    }, delay);
  };

  impactTags.addEventListener('pointerdown', pauseCarousel, { passive: true });
  impactTags.addEventListener('touchstart', pauseCarousel, { passive: true });
  impactTags.addEventListener('pointerup', () => scheduleResume(), { passive: true });
  impactTags.addEventListener('pointercancel', () => scheduleResume(), { passive: true });
  impactTags.addEventListener('touchend', () => scheduleResume(), { passive: true });
  impactTags.addEventListener('focusin', pauseCarousel);
  impactTags.addEventListener('focusout', () => scheduleResume(1000));

  setInterval(() => {
    if (paused || reducedMotionMq.matches) return;
    const maxScroll = impactTags.scrollWidth - impactTags.clientWidth;
    if (maxScroll <= 4) return;

    if (impactTags.scrollLeft >= maxScroll - 8) {
      impactTags.scrollTo({ left: 0, behavior: 'smooth' });
      return;
    }

    const listLeft = impactTags.getBoundingClientRect().left;
    const nextItem = [...impactTags.children].find(
      (li) => li.getBoundingClientRect().left - listLeft > 12
    );

    const targetLeft = nextItem
      ? impactTags.scrollLeft + (nextItem.getBoundingClientRect().left - listLeft)
      : 0;

    impactTags.scrollTo({
      left: Math.min(targetLeft, maxScroll),
      behavior: 'smooth',
    });
  }, 2200);
}
