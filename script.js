const header = document.querySelector('.site-header');
const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelectorAll('.main-nav a');

const hero = document.querySelector('.hero');
const updateHeader = () => {
  const heroInView = hero ? hero.getBoundingClientRect().bottom > 100 : false;
  header?.classList.toggle('scrolled', window.scrollY > 30);
  document.body.classList.toggle('hero-in-view', heroInView);
};
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });
window.addEventListener('resize', updateHeader, { passive: true });

menuToggle?.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.textContent = open ? 'Закрыть' : 'Меню';
});

navLinks.forEach((link) => link.addEventListener('click', () => {
  document.body.classList.remove('menu-open');
  menuToggle?.setAttribute('aria-expanded', 'false');
  if (menuToggle) menuToggle.textContent = 'Меню';
}));

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !document.body.classList.contains('menu-open')) return;
  document.body.classList.remove('menu-open');
  menuToggle?.setAttribute('aria-expanded', 'false');
  if (menuToggle) {
    menuToggle.textContent = 'Меню';
    menuToggle.focus();
  }
});

document.querySelectorAll('[data-year]').forEach((node) => {
  node.textContent = new Date().getFullYear();
});

const revealObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px' })
  : null;

document.querySelectorAll('.reveal').forEach((element) => {
  if (revealObserver) revealObserver.observe(element);
  else element.classList.add('visible');
});

const normalizePhone = normalizeLeadPhone;
const leadEndpoint = 'https://functions.yandexcloud.net/d4e7krvllu4d6glh521n';
const leadFallback = 'https://banizhochki.pages.dev/api/consultation';

async function findLeadEndpoint() {
  // Select a route before sending contact data. A failed POST may already have reached Telegram.
  try {
    const response = await fetch(leadEndpoint, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (response.status === 405) return leadEndpoint;
  } catch {
    // The browser could not reach the Yandex endpoint directly.
  }
  return leadFallback;
}

document.querySelectorAll('[data-lead-form]').forEach((form) => {
  const startedAt = Date.now();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const status = form.querySelector('.form-status');
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;
    const originalSubmitText = submit.textContent;
    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const phone = normalizePhone(String(data.get('phone') || '').trim());

    status.className = 'form-status';
    status.textContent = '';
    const digits = phone.replace(/\D/g, '');
    if (name.length < 2 || name.length > 80) {
      status.textContent = 'Укажите имя из 2–80 символов.';
      form.elements.name.focus();
      status.classList.add('error');
      return;
    }
    if (digits.length < 10 || digits.length > 15) {
      status.textContent = 'Проверьте номер телефона. Укажите от 10 до 15 цифр.';
      form.elements.phone.focus();
      status.classList.add('error');
      return;
    }

    if (data.get('consent') !== 'on') {
      status.textContent = 'Подтвердите согласие на обработку данных.';
      status.classList.add('error');
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Отправляем…';
    status.textContent = 'Отправляем заявку…';
    const quiz = form.closest('#quiz') ? window.saunaQuiz : null;
    quiz?.setSubmitting(true);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 22000);
    try {
      const endpoint = await findLeadEndpoint();
      const response = await fetch(endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          consent: data.get('consent') === 'on',
          website: String(data.get('website') || ''),
          elapsed: Date.now() - startedAt,
          page: window.location.pathname,
          ...quiz?.getLeadDetails()
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true) throw new Error('Lead delivery was not confirmed');
      form.reset();
      status.textContent = 'Спасибо! Заявка принята. Мы свяжемся с вами в рабочее время.';
      status.classList.add('success');
      quiz?.markSubmitted();
    } catch {
      const phoneLink = document.createElement('a');
      phoneLink.href = 'tel:+79157750909';
      phoneLink.textContent = '+7 915 775-09-09';
      status.replaceChildren('Не удалось подтвердить отправку. Можно повторить попытку или позвонить нам по номеру ', phoneLink, '.');
      status.classList.add('error');
    } finally {
      clearTimeout(timeout);
      submit.disabled = false;
      submit.textContent = originalSubmitText;
      quiz?.setSubmitting(false);
    }
  });
});

const reviewTrack = document.querySelector('.reviews-track');
if (reviewTrack) {
  const cards = [...reviewTrack.querySelectorAll('.review-card')];
  const previous = document.querySelector('.review-prev');
  const next = document.querySelector('.review-next');
  const position = document.querySelector('.review-position');
  const phoneLayout = matchMedia('(max-width: 500px)');
  let current = 0;
  const updateReviews = () => {
    if (!phoneLayout.matches) return;
    current = cards.reduce((closest, card, index) => Math.abs(card.offsetLeft - cards[0].offsetLeft - reviewTrack.scrollLeft) < Math.abs(cards[closest].offsetLeft - cards[0].offsetLeft - reviewTrack.scrollLeft) ? index : closest, 0);
    previous.disabled = current === 0;
    next.disabled = current === cards.length - 1;
    position.textContent = `${current + 1} из ${cards.length}`;
  };
  const goToReview = (index) => {
    if (!phoneLayout.matches) return;
    const target = Math.max(0, Math.min(cards.length - 1, index));
    reviewTrack.scrollTo({left: cards[target].offsetLeft - cards[0].offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  };
  previous.addEventListener('click', () => goToReview(current - 1));
  next.addEventListener('click', () => goToReview(current + 1));
  reviewTrack.addEventListener('scroll', updateReviews, {passive: true});
  reviewTrack.addEventListener('keydown', (event) => {
    if (!phoneLayout.matches || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    goToReview(current + (event.key === 'ArrowRight' ? 1 : -1));
  });
  window.addEventListener('resize', updateReviews);
  document.fonts.ready.then(updateReviews);
  updateReviews();
}
