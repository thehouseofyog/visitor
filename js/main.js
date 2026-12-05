(() => {
  "use strict";

  const CFG = Object.assign(
    { formEndpoint: "", email: "", instagram: "", season: "", seatsTotal: 12, seatsLeft: 3, waitlist: "" },
    window.HOUSE_OF_YOG || {}
  );
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } },
  };

  /* ─────────────── Threshold: one breath before entering ─────────────── */
  const threshold = $("#threshold");
  const cue = $("#breathCue");
  let breathTimers = [];

  function runBreath({ onDone }) {
    breathTimers.forEach(clearTimeout);
    breathTimers = [];
    // restart the CSS breathing animation so it aligns with the words
    const core = $(".breath__core", threshold);
    core.style.animation = "none";
    void core.offsetWidth;
    core.style.animation = "";

    const say = (text, at) => breathTimers.push(setTimeout(() => {
      cue.style.opacity = 0;
      setTimeout(() => { cue.textContent = text; cue.style.opacity = 1; }, 300);
    }, at));
    cue.textContent = "Breathe in";
    say("Breathe out", 4000);
    say("Welcome", 8000);
    breathTimers.push(setTimeout(onDone, 9200));
  }

  /* ─────────────── Ambient sound ─────────────── */
  const Sound = window.HOYSound;
  const soundToggle = $("#soundToggle");
  const soundLabel = $("#soundLabel");
  const prefs = {
    get() { try { return localStorage.getItem("hoy-sound"); } catch { return null; } },
    set(v) { try { localStorage.setItem("hoy-sound", v); } catch { /* ignore */ } },
  };
  function reflectSound() {
    const playing = !!(Sound && Sound.isOn());
    soundToggle.setAttribute("aria-pressed", String(playing));
    soundToggle.setAttribute("aria-label", playing ? "Pause ambient sound" : "Play ambient sound");
    soundLabel.textContent = playing ? "Sound on" : "Sound";
  }
  function startSound() {
    if (!Sound) return;
    try {
      Sound.start();
      prefs.set("on");
      updateScene();
    } catch (err) {
      // never let audio trouble stop someone from entering the site
      console.warn("Ambient sound could not start:", err);
    }
    reflectSound();
  }
  function stopSound() {
    if (!Sound) return;
    Sound.stop();
    prefs.set("off");
    reflectSound();
  }
  if (!Sound) { soundToggle.remove(); $("#enterSound").remove(); $(".threshold__hint").remove(); }
  else {
    soundToggle.addEventListener("click", () => (Sound.isOn() ? stopSound() : startSound()));
  }
  function showSoundToggle() {
    if (!Sound) return;
    soundToggle.classList.add("is-ready");
    if (!Sound.isOn()) soundToggle.classList.add("is-hinting");
  }
  // Returning visitors who chose sound before: resume on their first interaction
  // (browsers only allow audio after a click or key press).
  function armSoundResume() {
    if (!Sound || prefs.get() !== "on") return;
    const go = (e) => {
      if (e.target.closest && e.target.closest("#soundToggle")) return; // the toggle handles itself
      startSound();
      ["pointerdown", "keydown"].forEach((t) => window.removeEventListener(t, go, true));
    };
    ["pointerdown", "keydown"].forEach((t) => window.addEventListener(t, go, true));
  }

  function enterSite(withSound) {
    if (withSound === true) startSound();
    showSoundToggle();
    breathTimers.forEach(clearTimeout);
    threshold.classList.add("is-gone");
    threshold.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-locked");
    store.set("hoy-entered", "1");
    setTimeout(() => $$(".hero .reveal").forEach((el) => el.classList.add("in")), 400);
  }

  if (store.get("hoy-entered") || reduceMotion) {
    threshold.classList.add("is-gone");
    threshold.setAttribute("aria-hidden", "true");
    $$(".hero .reveal").forEach((el) => el.classList.add("in"));
    showSoundToggle();
    armSoundResume();
  } else {
    document.body.classList.add("is-locked");
    runBreath({ onDone: enterSite });
  }
  $("#enterBtn").addEventListener("click", () => enterSite(false));
  $("#enterSound")?.addEventListener("click", () => enterSite(true));

  // The small orb lets visitors take another breath at any time.
  const breathDot = $("#breathDot");
  breathDot.addEventListener("click", () => {
    $(".threshold__lead", threshold).innerHTML = "Pause.<br /><em>One breath, just for you.</em>";
    $("#enterBtn").textContent = "Return";
    const es = $("#enterSound");
    if (es) es.hidden = !!(Sound && Sound.isOn());
    if (es) es.lastChild.textContent = " Return with sound";
    const hint = $(".threshold__hint");
    if (hint) hint.hidden = true;
    threshold.classList.remove("is-gone");
    threshold.setAttribute("aria-hidden", "false");
    if (Sound) Sound.bowl();
    runBreath({ onDone: enterSite });
  });

  /* ─────────────── Reveal on scroll ─────────────── */
  const revealIO = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
    }),
    { threshold: 0.15, rootMargin: "0px 0px -6% 0px" }
  );
  $$(".reveal").forEach((el) => { if (!el.closest(".hero")) revealIO.observe(el); });

  /* ─────────────── Hero: floating motes of morning light ─────────────── */
  const motesCanvas = $("#motes");
  if (motesCanvas && !reduceMotion) {
    const mctx = motesCanvas.getContext("2d");
    let motes = [], mw = 0, mh = 0, mRaf = null, mVisible = true;
    const mResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      mw = motesCanvas.offsetWidth; mh = motesCanvas.offsetHeight;
      motesCanvas.width = mw * dpr; motesCanvas.height = mh * dpr;
      mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(70, (mw * mh) / 22000));
      motes = Array.from({ length: n }, () => ({
        x: Math.random() * mw, y: Math.random() * mh, r: 0.6 + Math.random() * 2.2,
        vx: 0.05 + Math.random() * 0.18, vy: -0.04 - Math.random() * 0.14, p: Math.random() * Math.PI * 2,
      }));
    };
    const mDraw = (t) => {
      mctx.clearRect(0, 0, mw, mh);
      for (const m of motes) {
        m.x += m.vx; m.y += m.vy + Math.sin(t / 2400 + m.p) * 0.06;
        if (m.x > mw + 10) m.x = -10;
        if (m.y < -10) { m.y = mh + 10; m.x = Math.random() * mw; }
        const a = 0.25 + 0.35 * Math.sin(t / 1300 + m.p);
        const g = mctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3);
        g.addColorStop(0, `rgba(255, 232, 190, ${Math.max(0.05, a)})`);
        g.addColorStop(1, "rgba(255, 232, 190, 0)");
        mctx.fillStyle = g;
        mctx.beginPath(); mctx.arc(m.x, m.y, m.r * 3, 0, Math.PI * 2); mctx.fill();
      }
      mRaf = mVisible ? requestAnimationFrame(mDraw) : null;
    };
    new IntersectionObserver((entries) => entries.forEach((e) => {
      mVisible = e.isIntersecting;
      if (mVisible && !mRaf) mRaf = requestAnimationFrame(mDraw);
    })).observe(motesCanvas);
    window.addEventListener("resize", () => { clearTimeout(mResize.t); mResize.t = setTimeout(mResize, 200); });
    mResize();
  }

  const heroMedia = $(".hero__media");
  const band = $(".band");
  const bandImg = band && $("img", band);
  const heroContent = $(".hero__content");
  const nav = $("#nav");
  const darkSections = $$('[data-theme="dark"]');
  let ticking = false;

  function onScroll() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    if (!reduceMotion && y < vh * 1.2) {
      heroMedia.style.transform = `translateY(${y * 0.3}px)`;
      heroContent.style.transform = `translateY(${y * 0.35}px)`;
      heroContent.style.opacity = Math.max(0, 1 - y / (vh * 0.7));
    }
    if (!reduceMotion && bandImg) {
      const r = band.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const prog = (r.top + r.height / 2 - vh / 2) / vh; // -1 … 1 as it passes
        bandImg.style.transform = `translateY(${prog * -8}%)`;
      }
    }
    nav.classList.toggle("is-scrolled", y > 40);
    const isDarkAt = (py) => darkSections.some((s) => { const r = s.getBoundingClientRect(); return r.top <= py && r.bottom >= py; });
    nav.classList.toggle("on-dark", isDarkAt(36));
    breathDot.classList.toggle("is-visible", y > vh * 0.6);
    breathDot.classList.toggle("on-dark", isDarkAt(vh - 30));
    soundToggle.classList.toggle("on-dark", isDarkAt(vh - 30));
    updateScene();
    ticking = false;
  }

  /* the soundscape follows the day: fuller waves by morning, aarti bells by night */
  const circleSec = $("#circle");
  function updateScene() {
    if (!Sound || !Sound.isOn()) return;
    const vh = window.innerHeight;
    const nightness = Math.min(1, Math.max(0, (vh - circleSec.getBoundingClientRect().top) / vh));
    const heroLeft = Math.max(0, 1 - window.scrollY / vh);
    const bandR = band ? band.getBoundingClientRect() : null;
    const bandIn = bandR && bandR.top < vh && bandR.bottom > 0 ? 0.8 : 0;
    Sound.setScene({ river: Math.max(0.35, heroLeft, bandIn) * (1 - nightness * 0.6), nightness });
  }
  window.addEventListener("scroll", () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });
  onScroll();

  /* ─────────────── Mobile nav ─────────────── */
  const toggle = $("#navToggle");
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  $$(".nav__links a").forEach((a) => a.addEventListener("click", () => {
    nav.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
  }));

  /* ─────────────── The five sheaths ─────────────── */
  const KOSHAS = [
    { where: "Where the pain is felt.", desc: "The body you can touch. Here we meet what you came with: the stiff back, the restless sleep, the ache with no name. Asana gently opens the door." },
    { where: "Where the pain moves.", desc: "Life force travels on the breath. Shallow or held breathing is often the first sign of an old fear. Prāṇāyāma teaches it to flow again." },
    { where: "Where the story is held.", desc: "Emotions, memories and patterns we repeat without knowing why. In meditation we watch them without judgement, and slowly they lose their grip." },
    { where: "Where the story is understood.", desc: "The witness within you, the part that can see why. Insight here changes how you respond to your own life, not only how you feel." },
    { where: "Where you return.", desc: "The soul. Pure, whole and never wounded. Every practice at The House of Yog leads here, to the stillness you were before anything happened to you." },
  ];
  const rings = $$(".kosha-ring");
  const kBtns = $$(".kosha-btn");
  const kDetail = $("#koshaDetail");
  let kActive = 0;
  function setKosha(k) {
    if (k === kActive) return;
    kActive = k;
    rings.forEach((r) => {
      const i = +r.dataset.k;
      r.classList.toggle("is-active", i === k);
      r.classList.toggle("is-inner", i > k);
    });
    kBtns.forEach((b) => {
      const on = +b.dataset.k === k;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", String(on));
    });
    kDetail.classList.add("is-swapping");
    setTimeout(() => {
      $("#koshaWhere").textContent = KOSHAS[k].where;
      $("#koshaDesc").textContent = KOSHAS[k].desc;
      kDetail.classList.remove("is-swapping");
    }, 380);
  }
  rings[0].classList.add("is-active");
  rings.slice(1).forEach((r) => r.classList.add("is-inner"));
  kBtns.forEach((b) => {
    b.addEventListener("click", () => setKosha(+b.dataset.k));
    b.addEventListener("mouseenter", () => setKosha(+b.dataset.k));
  });
  rings.forEach((r) => r.addEventListener("mouseenter", () => setKosha(+r.dataset.k)));
  $(".kosha-soul").addEventListener("mouseenter", () => setKosha(4));

  /* ─────────────── The yogic day (dinacharya) ─────────────── */
  const DAY = [
    { time: "4:00 am", label: "4 am", sa: "Brahma Muhūrta", en: "The creator's hour", sun: "#c9b6d9",
      desc: "We rise before the sun, while the world is still. The mind is clearest now, and the first breath of the day is given to silence." },
    { time: "5:30 am", label: "5:30", sa: "Prāṇāyāma & Āsana", en: "Breath first, then body", sun: "#f2b38f",
      desc: "As the sun rises over the Ganga, we wake the breath and then the body. The practice is slow and never forced. The body opens only where it feels safe." },
    { time: "8:00 am", label: "8 am", sa: "Sāttvika Āhāra", en: "Pure nourishment", sun: "#f5c46d",
      desc: "A simple, fresh breakfast, eaten slowly and with gratitude. In the yogic view, food is the first medicine." },
    { time: "11:00 am", label: "11 am", sa: "Svādhyāya", en: "Study of the self", sun: "#f3c04f",
      desc: "Reading the old texts, journaling, sitting with a question. Knowing yourself is the work of a lifetime, and it starts here, every day." },
    { time: "2:00 pm", label: "2 pm", sa: "Sevā", en: "Selfless service", sun: "#eea54a",
      desc: "The afternoon is given away: cooking for others, tending the garden, helping a stranger. Healing grows when it is shared." },
    { time: "6:30 pm", label: "6:30", sa: "Gaṅgā Āratī", en: "Evening gratitude", sun: "#e07b35",
      desc: "At dusk, small lamps are floated on the river. We offer the day back: what was heavy, what was learned, what we are thankful for." },
    { time: "9:00 pm", label: "9 pm", sa: "Dhyāna & Nidrā", en: "Stillness, then sleep", sun: "#e6e2f2",
      desc: "One last sitting in silence, then early, deep rest. The body does its deepest healing while you sleep." },
  ];
  const NS = "http://www.w3.org/2000/svg";
  const arcStops = $("#arcStops");
  const arcSun = $("#arcSun");
  const sunCore = $(".sunpath__sun-core");
  const dayPanel = $("#dayPanel");
  const dayControls = $("#dayControls");
  const cx = 500, cy = 380, rx = 440, ry = 330;
  const pos = DAY.map((_, i) => {
    const a = ((170 - (160 / (DAY.length - 1)) * i) * Math.PI) / 180;
    return { x: cx + rx * Math.cos(a), y: cy - ry * Math.sin(a), a };
  });
  let dActive = 0;
  let autoplay = null;

  DAY.forEach((d, i) => {
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "arc-stop");
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.setAttribute("aria-label", `${d.time}, ${d.sa}`);
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("cx", pos[i].x); c.setAttribute("cy", pos[i].y); c.setAttribute("r", 6);
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", pos[i].x + Math.cos(pos[i].a) * 34);
    t.setAttribute("y", pos[i].y - Math.sin(pos[i].a) * 30 + 4);
    t.textContent = d.label;
    g.append(c, t);
    g.addEventListener("click", () => { stopAuto(); setDay(i); });
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); stopAuto(); setDay(i); } });
    arcStops.appendChild(g);

    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("role", "tab"); b.textContent = d.label;
    b.addEventListener("click", () => { stopAuto(); setDay(i); });
    dayControls.appendChild(b);
  });

  function setDay(i, instant) {
    dActive = i;
    arcSun.style.transform = `translate(${pos[i].x}px, ${pos[i].y}px)`;
    sunCore.style.fill = DAY[i].sun;
    $$(".arc-stop", arcStops).forEach((g, j) => g.classList.toggle("is-active", j === i));
    $$("button", dayControls).forEach((b, j) => b.setAttribute("aria-selected", String(j === i)));
    const write = () => {
      $("#dayTime").textContent = DAY[i].time;
      $("#daySanskrit").textContent = DAY[i].sa;
      $("#dayEnglish").textContent = DAY[i].en;
      $("#dayDesc").textContent = DAY[i].desc;
      dayPanel.classList.remove("is-swapping");
    };
    if (instant) return write();
    dayPanel.classList.add("is-swapping");
    setTimeout(write, 450);
  }
  function stopAuto() { clearInterval(autoplay); autoplay = null; autoplayStopped = true; }
  let autoplayStopped = false;
  setDay(0, true);

  if (!reduceMotion) {
    new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting && !autoplay && !autoplayStopped) {
        autoplay = setInterval(() => setDay((dActive + 1) % DAY.length), 5200);
      } else if (!e.isIntersecting && autoplay) {
        clearInterval(autoplay); autoplay = null;
      }
    }), { threshold: 0.4 }).observe($(".sunpath"));
  }

  /* ─────────────── The circle: twelve lamps ─────────────── */
  const total = Math.max(1, +CFG.seatsTotal || 12);
  const left = Math.min(total, Math.max(0, +CFG.seatsLeft || 0));
  const words = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen"];
  $$(".js-seats-total").forEach((el) => (el.textContent = words[total] || String(total)));
  $$(".js-seats-total-n").forEach((el) => (el.textContent = total));
  $$(".js-seats-left").forEach((el) => (el.textContent = left));
  $$(".js-season").forEach((el) => (el.textContent = CFG.season));
  $$(".js-waitlist").forEach((el) => (el.textContent = CFG.waitlist));
  if (!CFG.waitlist) $(".availability__wait")?.remove();
  if (left === 0) $(".availability__count").innerHTML = "This circle is complete. <strong>Join the listening list.</strong>";

  const openIdx = new Set(Array.from({ length: left }, (_, k) => Math.min(total - 1, Math.floor(((k + 0.5) * total) / left))));
  const diyaWrap = $("#diyas");
  const diyas = [];
  for (let i = 0; i < total; i++) {
    const d = document.createElement("div");
    const p = total === 1 ? 0.5 : i / (total - 1);
    d.className = "diya is-unlit" + (openIdx.has(i) ? " is-open" : "");
    d.style.left = `${4 + p * 92}%`;
    d.style.bottom = `${Math.sin(Math.PI * p) * 80}px`;
    d.innerHTML = '<span class="diya__flame"></span><span class="diya__bowl"></span>';
    diyaWrap.appendChild(d);
    diyas.push(d);
  }
  const lightDiyas = () => diyas.forEach((d, i) => {
    if (d.classList.contains("is-open")) return;
    setTimeout(() => d.classList.remove("is-unlit"), reduceMotion ? 0 : 300 + i * 220);
  });
  new IntersectionObserver((entries, io) => entries.forEach((e) => {
    if (e.isIntersecting) { lightDiyas(); io.disconnect(); }
  }), { threshold: 0.5 }).observe(diyaWrap);

  /* ─────────────── Night sky ─────────────── */
  const canvas = $("#stars");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    let stars = [], w = 0, h = 0, raf = null, visible = false;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.offsetWidth; h = canvas.offsetHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((w * h) / 9000);
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h * 0.85,
        r: Math.random() * 1.1 + 0.2, p: Math.random() * Math.PI * 2, s: 0.4 + Math.random() * 1.2,
      }));
      draw(0);
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const a = reduceMotion ? 0.6 : 0.35 + 0.45 * Math.sin(s.p + (t / 1000) * s.s);
        ctx.globalAlpha = Math.max(0.05, a);
        ctx.fillStyle = "#f4ecdc";
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
    };
    const loop = (t) => { draw(t); raf = visible ? requestAnimationFrame(loop) : null; };
    new IntersectionObserver((entries) => entries.forEach((e) => {
      visible = e.isIntersecting;
      if (visible && !raf && !reduceMotion) raf = requestAnimationFrame(loop);
    })).observe(canvas);
    window.addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 200); });
    resize();
  }

  /* ─────────────── Invitation form ─────────────── */
  const form = $("#inviteForm");
  const offered = $("#offered");
  const submitBtn = $("#submitBtn");
  const intentionError = $("#intentionError");
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

  form.addEventListener("change", (e) => { if (e.target.name === "intention") intentionError.textContent = ""; });
  $$(".field input", form).forEach((i) => i.addEventListener("input", () => i.closest(".field").classList.remove("is-invalid")));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    if (fd.get("_gotcha")) return;
    const intentions = fd.getAll("intention");
    const name = (fd.get("name") || "").trim();
    const email = (fd.get("email") || "").trim();

    let ok = true;
    if (!intentions.length) { intentionError.textContent = "Choose at least one reason. Whatever is true today is enough."; ok = false; }
    if (!name) { $("#f-name").closest(".field").classList.add("is-invalid"); ok = false; }
    if (!emailOk(email)) { $("#f-email").closest(".field").classList.add("is-invalid"); ok = false; }
    if (!ok) {
      const first = !intentions.length ? $(".chip input") : (!name ? $("#f-name") : $("#f-email"));
      first.focus({ preventScroll: true });
      first.closest(".form__intentions, .field").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const summary = [
      `Name: ${name}`,
      `Email: ${email}`,
      `Phone: ${fd.get("phone") || "-"}`,
      `Location: ${fd.get("location") || "-"}`,
      `Reasons for visiting: ${intentions.join(", ")}`,
      `Would like to begin with: ${fd.get("preference")}`,
      "",
      "In their own words:",
      fd.get("message") || "-",
    ].join("\n");

    const firstName = name.split(/\s+/)[0];

    if (CFG.formEndpoint) {
      submitBtn.disabled = true;
      $(".btn-diya__label", submitBtn).textContent = "Offering…";
      try {
        const payload = new FormData();
        payload.append("name", name);
        payload.append("email", email);
        payload.append("phone", fd.get("phone") || "");
        payload.append("location", fd.get("location") || "");
        payload.append("reasons", intentions.join(", "));
        payload.append("preference", fd.get("preference") || "");
        payload.append("message", fd.get("message") || "");
        payload.append("_subject", `New intention from ${name}, The House of Yog`);
        const res = await fetch(CFG.formEndpoint, { method: "POST", body: payload, headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error(String(res.status));
        showOffered(firstName);
      } catch {
        submitBtn.disabled = false;
        $(".btn-diya__label", submitBtn).textContent = "Offer your intention";
        intentionError.innerHTML = `The river is restless right now and your message didn't send. Please try again, or <a href="mailto:${CFG.email}">write to us directly</a>.`;
      }
    } else {
      const subject = encodeURIComponent(`An intention for The House of Yog: ${name}`);
      window.location.href = `mailto:${CFG.email}?subject=${subject}&body=${encodeURIComponent(summary)}`;
      showOffered(firstName, true);
    }
  });

  function showOffered(firstName, viaMail) {
    $("#offeredName").textContent = firstName || "friend";
    if (viaMail) {
      $("h3", offered).innerHTML = `Your lamp is ready, <span>${escapeHtml(firstName || "friend")}</span>.`;
      $("p", offered).textContent = "Your email app has opened with your words written out. Press send to place your lamp on the river, and Smriti or Mahie will reply personally.";
    }
    form.hidden = true;
    offered.hidden = false;
    if (Sound) Sound.bell();
    offered.focus({ preventScroll: true });
    offered.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function escapeHtml(s) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  /* ─────────────── Footer & config ─────────────── */
  $("#year").textContent = new Date().getFullYear();
  const mail = $(".js-email");
  if (CFG.email) mail.href = `mailto:${CFG.email}`; else mail.remove();
  const ig = $(".js-instagram");
  if (CFG.instagram) ig.href = CFG.instagram;
  else { ig.nextElementSibling?.remove(); ig.remove(); }
})();
