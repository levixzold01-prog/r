/* Barbearia Prime: menu, horários, agendamento pelo WhatsApp, galeria e animações.
   Horários, serviços e número do WhatsApp são lidos do index.html. */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const WHATSAPP = document.body.dataset.whatsapp;
  const DAYS_AHEAD = 21;     // quantos dias aparecem no agendamento
  const SLOT_MINUTES = 30;   // intervalo entre os horários oferecidos
  const DEFAULT_NOTE = $("[data-status]").textContent;

  /* ---------- Horários (lidos da tabela) ---------- */
  const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const fmt = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}h${min % 60 ? String(min % 60).padStart(2, "0") : ""}`;

  const schedule = {};
  $$("tr[data-day]").forEach((row) => {
    schedule[row.dataset.day] = {
      row,
      confirm: "confirm" in row.dataset,
      ranges: row.dataset.hours.split(",").filter(Boolean).map((r) => r.split("-").map(toMin)),
    };
  });

  /* Data e hora de Bacabal, qualquer que seja o fuso do aparelho */
  function nowInBacabal() {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Fortaleza", hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(new Date()).map((x) => [x.type, Number(x.value)]));
    return { date: new Date(Date.UTC(p.year, p.month - 1, p.day)), minutes: p.hour * 60 + p.minute };
  }

  const AXIS = [toMin("08:00"), toMin("20:00")];
  Object.values(schedule).forEach(({ row, ranges }) => {
    ranges.forEach(([a, b]) => {
      const bar = document.createElement("i");
      const pct = (v) => ((v - AXIS[0]) / (AXIS[1] - AXIS[0])) * 100;
      bar.style.left = `${pct(a)}%`;
      bar.style.width = `${pct(b) - pct(a)}%`;
      $(".hours__bar", row).append(bar);
    });
  });

  function updateStatus() {
    const { date, minutes } = nowInBacabal();
    const today = date.getUTCDay();
    const { ranges, confirm } = schedule[today];
    const current = ranges.find(([a, b]) => minutes >= a && minutes < b);
    const next = ranges.find(([a]) => a > minutes);
    const el = $("[data-open-status]");
    Object.entries(schedule).forEach(([d, s]) => s.row.classList.toggle("is-today", Number(d) === today));
    el.classList.toggle("is-open", Boolean(current) && !confirm);
    if (confirm) el.textContent = "Hoje é sexta-feira: confirme o horário";
    else if (current) el.textContent = `Aberto agora, até ${fmt(current[1])}`;
    else if (next) el.textContent = `Fechado agora, abre às ${fmt(next[0])}`;
    else el.textContent = "Fechado agora";
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  /* ---------- Menu ---------- */
  const header = $("[data-header]");
  const menuBtn = $(".menu-btn");
  const mobile = matchMedia("(max-width: 1119px)");

  function setMenu(open) {
    header.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", open);
    menuBtn.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    document.body.style.overflow = open ? "hidden" : "";
    // Com o menu aberto, o foco do teclado não sai do cabeçalho
    $$("main, footer, .whats").forEach((el) => { el.inert = open; });
  }
  menuBtn.addEventListener("click", () => setMenu(!header.classList.contains("is-open")));
  $("#menu").addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && header.classList.contains("is-open")) { setMenu(false); menuBtn.focus(); }
  });
  mobile.addEventListener("change", () => setMenu(false));

  const onScroll = () => header.classList.toggle("is-solid", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Destaca no menu a seção visível */
  const navLinks = $$("#menu li a");
  const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navLinks.forEach((a) => {
      if (a.hash === `#${e.target.id}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }), { rootMargin: "-45% 0px -50%" });
  $$("main section[id]").forEach((s) => spy.observe(s));

  /* ---------- Animações de rolagem ---------- */
  const reveal = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); reveal.unobserve(e.target); }
  }), { rootMargin: "0px 0px -8%" });
  $$(".reveal").forEach((el) => reveal.observe(el));

  /* ---------- Agendamento ---------- */
  const form = $("[data-booking]");
  const daysBox = $("[data-days]");
  const timesBox = $("[data-times]");
  const note = $("[data-status]");
  const dateText = (d, opts) => new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...opts }).format(d);
  const longDate = (iso) => dateText(new Date(`${iso}T00:00:00Z`), { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });

  function slotsFor(date) {
    const now = nowInBacabal();
    const isToday = date.getTime() === now.date.getTime();
    const slots = [];
    schedule[date.getUTCDay()].ranges.forEach(([a, b]) => {
      for (let t = a; t + SLOT_MINUTES <= b; t += SLOT_MINUTES) if (!isToday || t > now.minutes) slots.push(t);
    });
    return slots;
  }

  function chip(kind, name, value, disabled = false) {
    const label = document.createElement("label");
    label.className = `chip chip--${kind}`;
    const input = document.createElement("input");
    Object.assign(input, { type: "radio", name, value, disabled, required: true });
    label.append(input);
    return label;
  }

  function renderDays() {
    const { date: start } = nowInBacabal();
    for (let i = 0; i < DAYS_AHEAD; i++) {
      const d = new Date(start.getTime() + i * 864e5);
      const iso = d.toISOString().slice(0, 10);
      const closed = !schedule[d.getUTCDay()].ranges.length;
      const off = !slotsFor(d).length;
      const el = chip("day", "data", iso, off);
      $("input", el).setAttribute("aria-label", longDate(iso) + (closed ? ", fechado" : off ? ", encerrado" : ""));
      const week = i === 0 ? "Hoje" : dateText(d, { weekday: "short" }).replace(".", "");
      const foot = closed ? "Fechado" : dateText(d, { month: "short" }).replace(".", "");
      el.insertAdjacentHTML("beforeend", `<span>${week}</span><b>${d.getUTCDate()}</b><span>${foot}</span>`);
      daysBox.append(el);
    }
  }

  function renderTimes(iso) {
    const date = new Date(`${iso}T00:00:00Z`);
    const slots = slotsFor(date);
    timesBox.replaceChildren();
    if (schedule[date.getUTCDay()].confirm) {
      timesBox.insertAdjacentHTML("beforeend", '<p class="hint--gold">O horário de sexta-feira precisa ser confirmado com a barbearia.</p>');
    }
    [["Manhã", 0, 720], ["Tarde", 720, 1080], ["Noite", 1080, 1440]].forEach(([title, from, to]) => {
      const group = slots.filter((t) => t >= from && t < to);
      if (!group.length) return;
      const box = document.createElement("div");
      box.className = "times";
      group.forEach((t) => { const el = chip("time", "horario", fmt(t)); el.append(fmt(t)); box.append(el); });
      timesBox.insertAdjacentHTML("beforeend", `<p class="times__label">${title}</p>`);
      timesBox.append(box);
    });
  }

  const values = () => {
    const f = new FormData(form);
    const iso = f.get("data");
    return {
      nome: (f.get("nome") || "").trim().replace(/\s+/g, " "),
      servico: f.get("servico") || "",
      data: iso ? longDate(iso) : "",
      horario: f.get("horario") || "",
    };
  };

  function updateTicket() {
    Object.entries(values()).forEach(([k, v]) => { $(`[data-out="${k}"]`).textContent = v || "–"; });
    note.textContent = DEFAULT_NOTE;
  }

  const ERRORS = {
    nome: "Informe seu nome.",
    servico: "Selecione o serviço desejado.",
    data: "Escolha uma data.",
    horario: "Escolha um horário de preferência.",
  };
  function setError(field, message) {
    $(`#erro-${field}`).textContent = message;
    const control = $(`#${field}`);
    if (control) control.setAttribute("aria-invalid", Boolean(message));
  }

  form.addEventListener("input", (e) => {
    if (e.target.name === "data") { renderTimes(e.target.value); setError("horario", ""); }
    if (e.target.name in ERRORS) setError(e.target.name, "");
    updateTicket();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = values();
    const missing = Object.keys(ERRORS).filter((k) => !v[k]);
    Object.keys(ERRORS).forEach((k) => setError(k, missing.includes(k) ? ERRORS[k] : ""));
    if (missing.length) {
      const first = $(`[name="${missing[0]}"]:not(:disabled)`, form) || $('[name="data"]:not(:disabled)', form);
      first.focus({ preventScroll: true });
      first.closest(".field").scrollIntoView({ block: "center" });
      return;
    }
    const text = [
      "Olá, Barbearia Prime! Gostaria de solicitar um agendamento.", "",
      `Nome: ${v.nome}`, `Serviço: ${v.servico}`, `Data: ${v.data}`, `Horário de preferência: ${v.horario}`, "",
      "Aguardo a confirmação do horário.",
    ].join("\n");
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
    note.textContent = "Envie a mensagem no WhatsApp para concluir o pedido. A barbearia confirma o horário por lá.";
    const tab = window.open(url, "_blank");
    if (tab) tab.opener = null; else location.href = url;
  });

  /* Botões "Agendar" dos serviços já deixam o serviço selecionado */
  $$("[data-book]").forEach((a) => a.addEventListener("click", () => {
    form.elements.servico.value = a.dataset.book;
    setError("servico", "");
    updateTicket();
  }));

  renderDays();
  updateTicket();

  /* ---------- Galeria ampliada ---------- */
  const box = $(".lightbox");
  const shots = $$("[data-lightbox]");
  let index = 0;
  function show(i) {
    index = (i + shots.length) % shots.length;
    const a = shots[index];
    const demo = $(".shot__demo", a);
    $("img", box).src = a.href;
    $("img", box).alt = $("img", a).alt;
    $("figcaption", box).textContent = $(".shot__label", a).textContent + (demo ? ` (${demo.textContent.toLowerCase()})` : "");
  }
  shots.forEach((a, i) => a.addEventListener("click", (e) => { e.preventDefault(); show(i); box.showModal(); }));
  $("[data-prev]", box).addEventListener("click", () => show(index - 1));
  $("[data-next]", box).addEventListener("click", () => show(index + 1));
  $("[data-close]", box).addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => { if (e.target === box || e.target.tagName === "FIGURE") box.close(); });
  box.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") show(index - 1);
    if (e.key === "ArrowRight") show(index + 1);
  });

  $("[data-year]").textContent = new Date().getFullYear();
})();
