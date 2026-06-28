const body = document.body;
const toggle = document.querySelector("[data-menu-toggle]");
const nav = document.querySelector("[data-nav]");

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

const forcePageTop = () => {
  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
};

toggle?.addEventListener("click", () => {
  const isOpen = body.classList.toggle("menu-open");
  toggle.setAttribute("aria-label", isOpen ? "Закрыть меню" : "Открыть меню");
});

nav?.addEventListener("click", (event) => {
  if (event.target instanceof HTMLAnchorElement) {
    body.classList.remove("menu-open");
    toggle?.setAttribute("aria-label", "Открыть меню");
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    body.classList.remove("menu-open");
    toggle?.setAttribute("aria-label", "Открыть меню");
  }
});

const featureDemo = document.querySelector("[data-feature-demo]");
const interfaceDemo = document.querySelector("[data-interface-demo]");
const audienceDemo = document.querySelector("[data-audience-demo]");
const statsDemo = document.querySelector("[data-stats-demo]");
const footerDemo = document.querySelector("[data-footer-demo]");
const introOverlay = document.querySelector("[data-intro-overlay]");
const introVideo = document.querySelector("[data-intro-video]");
const heroCard = document.querySelector(".hero-card");
const heroVideo = document.querySelector("[data-hero-video]");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const supportsHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const wait = (delay) => new Promise((resolve) => window.setTimeout(resolve, delay));

const disableMobileMainHitTesting = () => {
  const touchQuery = window.matchMedia("(pointer: coarse)");
  const pageShell = document.querySelector(".page-shell");

  if (!pageShell) return;

  const apply = () => {
    const shouldDisable = touchQuery.matches;
    const elements = [pageShell, ...pageShell.querySelectorAll("*")];

    elements.forEach((element) => {
      if (!(element instanceof HTMLElement || element instanceof SVGElement)) return;

      element.style.pointerEvents = shouldDisable ? "none" : "";

      if (element instanceof HTMLElement) {
        element.style.webkitTapHighlightColor = shouldDisable ? "transparent" : "";
        element.style.webkitTouchCallout = shouldDisable ? "none" : "";
        element.style.userSelect = shouldDisable ? "none" : "";
      }
    });
  };

  apply();
  touchQuery.addEventListener?.("change", apply);
};

disableMobileMainHitTesting();

const markHeroVideoReady = () => {
  heroCard?.classList.remove("video-fallback");
};

const markHeroVideoFallback = () => {
  heroCard?.classList.add("video-fallback");
};

const preventIntroScroll = (event) => {
  event.preventDefault();
};

introOverlay?.addEventListener("wheel", preventIntroScroll, { passive: false });
introOverlay?.addEventListener("touchmove", preventIntroScroll, { passive: false });

if (heroVideo instanceof HTMLVideoElement) {
  heroVideo.addEventListener("loadeddata", markHeroVideoReady);
  heroVideo.addEventListener("canplay", markHeroVideoReady);
  heroVideo.addEventListener("seeked", markHeroVideoReady);
  heroVideo.addEventListener("error", markHeroVideoFallback);
}

const completeIntro = async () => {
  forcePageTop();
  body.classList.remove("intro-pending", "intro-lock");
  body.classList.add("intro-done");

  if (introOverlay) {
    introOverlay.classList.add("is-hidden");
    await wait(240);
    introOverlay.remove();
  }
};

const revealIntroContent = async () => {
  body.classList.remove("intro-pending");
  body.classList.add("intro-revealing");

  const heroLogo = document.querySelector(".hero-logo-pill");

  if (introOverlay && heroLogo) {
    const overlayRect = introOverlay.getBoundingClientRect();
    const logoRect = heroLogo.getBoundingClientRect();
    const logoStyle = getComputedStyle(heroLogo);

    introOverlay.style.setProperty("--intro-brand-left", `${logoRect.left + logoRect.width / 2 - overlayRect.left}px`);
    introOverlay.style.setProperty("--intro-brand-top", `${logoRect.top + logoRect.height / 2 - overlayRect.top}px`);
    introOverlay.style.setProperty("--intro-brand-width", `${logoRect.width}px`);
    introOverlay.style.setProperty("--intro-brand-height", `${logoRect.height}px`);
    introOverlay.style.setProperty("--intro-brand-radius", logoStyle.borderRadius);
    introOverlay.classList.add("is-aligning");
    await wait(620);

    forcePageTop();
    body.classList.remove("intro-lock", "intro-revealing");
    body.classList.add("intro-done");

    introOverlay.classList.add("is-hidden");
    await wait(520);
    introOverlay.remove();
  }

  if (!body.classList.contains("intro-done")) {
    forcePageTop();
    body.classList.remove("intro-lock", "intro-revealing");
    body.classList.add("intro-done");
  }
};

const waitForVideoMetadata = (video) =>
  new Promise((resolve) => {
    if (video.readyState >= 1) {
      resolve();
      return;
    }

    video.addEventListener("loadedmetadata", resolve, { once: true });
    window.setTimeout(resolve, 900);
  });

const waitForVideoFrame = (video) =>
  new Promise((resolve) => {
    if (video.readyState >= 2 && video.videoWidth > 0) {
      resolve();
      return;
    }

    video.addEventListener("loadeddata", resolve, { once: true });
    video.addEventListener("seeked", resolve, { once: true });
    window.setTimeout(resolve, 700);
  });

const syncHeroVideo = async () => {
  if (!(introVideo instanceof HTMLVideoElement) || !(heroVideo instanceof HTMLVideoElement)) return;

  introVideo.pause();
  await waitForVideoMetadata(heroVideo);

  const currentTime = Number.isFinite(introVideo.currentTime) ? introVideo.currentTime : 0;
  const maxTime = Number.isFinite(heroVideo.duration) ? Math.max(heroVideo.duration - 0.04, 0) : currentTime;
  heroVideo.currentTime = Math.min(currentTime, maxTime);
  heroVideo.pause();
  await waitForVideoFrame(heroVideo);

  if (heroVideo.readyState >= 2 && heroVideo.videoWidth > 0) {
    markHeroVideoReady();
  } else {
    markHeroVideoFallback();
  }
};

const runIntro = async () => {
  if (!introOverlay || !heroCard || reduceMotion) {
    forcePageTop();
    await completeIntro();
    return;
  }

  forcePageTop();

  if (introVideo instanceof HTMLVideoElement) {
    introVideo.currentTime = 0;
    introVideo.play().catch(() => {});
  }

  await wait(2250);
  introOverlay.classList.add("is-dark", "is-logo-visible");

  await wait(850);
  forcePageTop();
  const rect = heroCard.getBoundingClientRect();
  const radius = getComputedStyle(heroCard).borderRadius;

  introOverlay.classList.add("is-shrinking");
  introOverlay.style.top = `${rect.top}px`;
  introOverlay.style.right = `${window.innerWidth - rect.right}px`;
  introOverlay.style.bottom = `${window.innerHeight - rect.bottom}px`;
  introOverlay.style.left = `${rect.left}px`;
  introOverlay.style.borderRadius = radius;
  introOverlay.style.boxShadow = "0 30px 60px -30px rgba(20, 30, 15, 0.38)";

  await wait(820);
  await syncHeroVideo();
  await revealIntroContent();
};

runIntro();

const runningCards = new Set();
const runningStats = new Set();

const setActiveAge = (card, age) => {
  const agePills = card.querySelectorAll("[data-age]");

  agePills.forEach((pill) => {
    pill.classList.toggle("active", pill.dataset.age === age);
  });
};

const updateAgeNote = async (card, age, text) => {
  const note = card.querySelector(".age-note");
  const label = card.querySelector("[data-age-label]");
  const paragraph = card.querySelector("[data-age-text]");

  if (!note || !label || !paragraph) return;

  note.classList.add("is-switching");
  await wait(180);
  label.textContent = `Для ${age}+`;
  paragraph.textContent = text;
  note.classList.remove("is-switching");
};

const runAudioDemo = async (card) => {
  const time = card.querySelector("[data-audio-time]");

  if (!time) return;

  card.classList.add("demo-active");
  const steps = ["1:24 / 3:42", "1:25 / 3:42", "1:26 / 3:42"];

  for (const step of steps) {
    time.textContent = step;
    await wait(240);
  }

  await wait(140);
  card.classList.remove("demo-active");
};

const runQuizDemo = async (card) => {
  const correct = card.querySelector('[data-quiz-option="correct"]');

  if (!correct) return;

  card.querySelectorAll(".quiz-panel button").forEach((button) => {
    button.classList.remove("active", "is-selecting");
  });

  await wait(260);
  correct.classList.add("active", "is-selecting");
  await wait(240);
  correct.classList.remove("is-selecting");
};

const runFavoriteDemo = async (card) => {
  const hearts = card.querySelectorAll("[data-save-heart]");

  if (!hearts?.length) return;

  hearts.forEach((heart) => {
    heart.classList.add("is-empty");
    heart.classList.remove("is-popping");
  });

  for (const heart of hearts) {
    await wait(160);
    heart.classList.remove("is-empty");
    heart.classList.add("is-popping");
  }

  await wait(300);
  hearts.forEach((heart) => heart.classList.remove("is-popping"));
};

const runAgeDemo = async (card) => {
  setActiveAge(card, "3");
  await updateAgeNote(card, "3", "«Тигр мурлычет, когда ему спокойно и уютно.»");
  await wait(360);
  setActiveAge(card, "6");
  await updateAgeNote(card, "6", "«Слон может весить как 80 первоклассников вместе!»");
};

const runCardDemo = async (card) => {
  if (runningCards.has(card)) return;

  runningCards.add(card);

  if (card.classList.contains("audio-card")) {
    await runAudioDemo(card);
  } else if (card.classList.contains("quiz-card")) {
    await runQuizDemo(card);
  } else if (card.classList.contains("favorite-card")) {
    await runFavoriteDemo(card);
  } else if (card.classList.contains("age-card")) {
    await runAgeDemo(card);
  }

  runningCards.delete(card);
};

const runFeatureDemo = async () => {
  const cards = featureDemo.querySelectorAll(".feature-card");

  featureDemo.classList.add("is-visible");

  for (const card of cards) {
    card.classList.add("is-revealed");
    await wait(430);
    await runCardDemo(card);
    await wait(140);
  }
};

if (featureDemo && !reduceMotion) {
  featureDemo.classList.add("motion-ready");

  if (supportsHover) {
    featureDemo.addEventListener("mouseover", (event) => {
      const card = event.target instanceof Element ? event.target.closest(".feature-card") : null;

      if (!card || !featureDemo.contains(card)) return;
      if (event.relatedTarget instanceof Node && card.contains(event.relatedTarget)) return;
      if (!card.classList.contains("is-revealed")) return;

      runCardDemo(card);
    });
  }

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;

      observer.disconnect();
      runFeatureDemo();
    },
    {
      rootMargin: "0px 0px -8% 0px",
      threshold: 0.12,
    },
  );

  observer.observe(featureDemo);
}

if (interfaceDemo && !reduceMotion) {
  interfaceDemo.classList.add("motion-ready");

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;

      observer.disconnect();
      interfaceDemo.classList.add("is-visible");
    },
    {
      rootMargin: "0px 0px -12% 0px",
      threshold: 0.16,
    },
  );

  observer.observe(interfaceDemo);
}

if (audienceDemo && !reduceMotion) {
  audienceDemo.classList.add("motion-ready");

  const observer = new IntersectionObserver(
    async ([entry]) => {
      if (!entry?.isIntersecting) return;

      observer.disconnect();

      for (const card of audienceDemo.querySelectorAll(".audience-card")) {
        card.classList.add("is-revealed");
        await wait(260);
      }
    },
    {
      rootMargin: "0px 0px -18% 0px",
      threshold: 0.18,
    },
  );

  observer.observe(audienceDemo);
}

const animateStatNumber = (element, duration = 520) =>
  new Promise((resolve) => {
    const target = Number(element.dataset.statValue);
    const suffix = element.dataset.statSuffix ?? "";

    if (!Number.isFinite(target)) {
      resolve();
      return;
    }

    const start = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      element.textContent = `${Math.round(target * eased)}${suffix}`;

      if (progress < 1) {
        window.requestAnimationFrame(tick);
      } else {
        element.textContent = `${target}${suffix}`;
        resolve();
      }
    };

    element.textContent = `0${suffix}`;
    window.requestAnimationFrame(tick);
  });

const resetStatNumber = (element) => {
  const suffix = element.dataset.statSuffix ?? "";
  element.textContent = `0${suffix}`;
};

const animateStatAgePills = async (card) => {
  const pills = card.querySelectorAll(".compact b");

  if (!pills.length) return;

  for (const pill of pills) {
    pills.forEach((item) => item.classList.toggle("active", item === pill));
    await wait(130);
  }

  pills.forEach((item) => item.classList.toggle("active", item.textContent.trim() === "6+"));
};

const runStatCardDemo = async (card) => {
  if (runningStats.has(card)) return;

  runningStats.add(card);
  card.classList.add("demo-active");

  const number = card.querySelector("[data-stat-value]");
  const numberPromise = number ? animateStatNumber(number) : wait(520);

  if (card.classList.contains("quiz-stat")) {
    await Promise.all([numberPromise, wait(1040)]);
  } else if (card.querySelector(".compact")) {
    await Promise.all([numberPromise, animateStatAgePills(card)]);
  } else {
    await numberPromise;
  }

  await wait(240);
  card.classList.remove("demo-active");
  runningStats.delete(card);
};

const runStatsDemo = async () => {
  const cards = statsDemo.querySelectorAll(".stat-card");

  statsDemo.classList.add("is-visible");

  for (const card of cards) {
    card.classList.add("is-revealed");
    await wait(120);
    await runStatCardDemo(card);
    await wait(120);
  }
};

if (statsDemo && !reduceMotion) {
  statsDemo.classList.add("motion-ready");
  statsDemo.querySelectorAll("[data-stat-value]").forEach(resetStatNumber);

  if (supportsHover) {
    statsDemo.addEventListener("mouseover", (event) => {
      const card = event.target instanceof Element ? event.target.closest(".stat-card") : null;

      if (!card || !statsDemo.contains(card)) return;
      if (event.relatedTarget instanceof Node && card.contains(event.relatedTarget)) return;
      if (!card.classList.contains("is-revealed")) return;

      runStatCardDemo(card);
    });
  }

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;

      observer.disconnect();
      runStatsDemo();
    },
    {
      rootMargin: "0px 0px -18% 0px",
      threshold: 0.2,
    },
  );

  observer.observe(statsDemo);
}

if (footerDemo && !reduceMotion) {
  footerDemo.classList.add("motion-ready");

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;

      observer.disconnect();
      footerDemo.classList.add("is-visible");
    },
    {
      rootMargin: "0px 0px -16% 0px",
      threshold: 0.24,
    },
  );

  observer.observe(footerDemo);
}
