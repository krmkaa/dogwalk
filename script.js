"use strict";

/* Заявки отправляются через бесплатный сервис FormSubmit.co на почту владельца.
   Если клиент указал email, FormSubmit автоматически отправляет ему письмо с номером заявки. */
const OWNER_EMAIL = "krmkaa52@gmail.com";
const SEND_ENDPOINT = `https://formsubmit.co/ajax/${OWNER_EMAIL}`;

const makeApplicationId = () => `DW-${Date.now().toString().slice(-6)}`;

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  initBurger();
  initHeaderShadow();
  initActiveNav();
  initReveal();
  initToTop();
  initStickyCta();
  initCarousel();
  initGallery();
  initCalculator();
  initPriceButtons();
  initPhoneMask(document.getElementById("phone"));
  initPhoneMask(document.getElementById("wPhone"));
  initApplications();
  initModal();
  initForm();
  initWalkerForm();
  initTeam();
  initZone();
  setYear();
});

/* ---------- Отправка на почту ----------
   Возвращает "sent", если письмо ушло, или "offline", если сервис недоступен
   (нет интернета, форма ещё не активирована) — тогда клиенту предлагается WhatsApp. */
async function sendPayload(payload, { id, title, fields }) {
  if (payload.website) return "sent";

  const body = {
    _subject: `Новая заявка ${id} — ${title}`,
    _template: "table",
    _captcha: "false",
    "Номер заявки": id,
    "Тип": title,
  };
  fields.forEach(([label, value]) => {
    if (value) body[label] = value;
  });
  if (payload.email) {
    body.email = payload.email;
    body._replyto = payload.email;
    body._autoresponse =
      `Здравствуйте, ${payload.name}! Ваша заявка ${id} («${title}») принята. ` +
      "Мы свяжемся с вами в течение 15 минут. Сохраните номер заявки — назовите его менеджеру. Команда DogWalk.";
  }

  let response;
  try {
    response = await fetch(SEND_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
    });
  } catch (error) {
    return "offline";
  }

  const result = await response.json().catch(() => ({}));
  if (response.ok && String(result.success) === "true") return "sent";
  if (/activat/i.test(result.message || "")) return "offline";
  throw new Error("Не удалось отправить заявку");
}

function whatsappLink(text) {
  return `https://wa.me/79991234567?text=${encodeURIComponent(text)}`;
}

/* ---------- Мои заявки ----------
   Каждая отправленная форма сохраняется в браузере пользователя и появляется
   в окне «Мои заявки» в виде кликабельной карточки с деталями и статусом. */
let addApplication = (data) => ({ id: "", ...data });
let openApplication = () => {};

function initApplications() {
  const STORAGE_KEY = "dogwalk-applications";
  const modal = document.getElementById("appsModal");
  const openBtn = document.getElementById("appsOpen");
  const countEl = document.getElementById("appsCount");
  const closeBtn = document.getElementById("appsClose");
  const listView = document.getElementById("appsListView");
  const detailView = document.getElementById("appsDetailView");
  const list = document.getElementById("appsList");
  const empty = document.getElementById("appsEmpty");
  const backBtn = document.getElementById("appsBack");
  const dNumber = document.getElementById("appDetailNumber");
  const dTitle = document.getElementById("appDetailTitle");
  const dStatus = document.getElementById("appDetailStatus");
  const dTimeline = document.getElementById("appDetailTimeline");
  const dFields = document.getElementById("appDetailFields");
  const dWhatsapp = document.getElementById("appDetailWhatsapp");
  const dCancel = document.getElementById("appDetailCancel");

  const STATUS = {
    new: { label: "На рассмотрении", cls: "is-new" },
    pending: { label: "Ждёт подтверждения", cls: "is-pending" },
    cancelled: { label: "Отменена", cls: "is-cancelled" },
  };

  let memoryStore = [];
  let lastFocused = null;
  let currentId = null;

  const load = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (error) {
      return memoryStore;
    }
  };

  const save = (apps) => {
    memoryStore = apps;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(apps));
    } catch (error) {
      /* localStorage недоступен — заявки хранятся до перезагрузки страницы */
    }
  };

  const formatDate = (iso) =>
    new Date(iso).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });


  const updateCount = () => {
    const active = load().filter((a) => a.status !== "cancelled").length;
    countEl.textContent = String(active);
    countEl.classList.toggle("is-empty", active === 0);
    openBtn.setAttribute("aria-label", `Мои заявки: ${active}`);
  };

  const renderList = () => {
    const apps = load();
    list.replaceChildren();
    empty.hidden = apps.length > 0;
    list.hidden = apps.length === 0;

    apps.forEach((app) => {
      const status = STATUS[app.status] || STATUS.new;
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "app-card";
      btn.dataset.id = app.id;

      const top = document.createElement("span");
      top.className = "app-card__top";
      const num = document.createElement("span");
      num.className = "app-card__number";
      num.textContent = app.id;
      const badge = document.createElement("span");
      badge.className = `apps__status ${status.cls}`;
      badge.textContent = status.label;
      top.append(num, badge);

      const title = document.createElement("span");
      title.className = "app-card__title";
      title.textContent = app.title;

      const meta = document.createElement("span");
      meta.className = "app-card__meta";
      meta.textContent = `${app.type === "walker" ? "Анкета" : "Прогулка"} · ${formatDate(app.createdAt)}`;

      const arrow = document.createElement("span");
      arrow.className = "app-card__arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";

      btn.append(top, title, meta, arrow);
      btn.addEventListener("click", () => showDetail(app.id));
      li.append(btn);
      list.append(li);
    });
  };

  const showDetail = (id) => {
    const app = load().find((a) => a.id === id);
    if (!app) return showList();
    currentId = id;
    const status = STATUS[app.status] || STATUS.new;

    dNumber.textContent = `Заявка ${app.id}`;
    dTitle.textContent = app.title;
    dStatus.className = `apps__status ${status.cls}`;
    dStatus.textContent = status.label;

    const steps = [
      { text: `Создана ${formatDate(app.createdAt)}`, done: true },
      {
        text: app.delivery === "sent" ? "Отправлена менеджеру" : "Продублируйте в WhatsApp для подтверждения",
        done: app.delivery === "sent",
      },
      app.status === "cancelled"
        ? { text: `Отменена ${formatDate(app.cancelledAt)}`, done: true, cancelled: true }
        : { text: app.type === "walker" ? "Приглашение на собеседование" : "Звонок менеджера", done: false },
    ];
    dTimeline.replaceChildren(
      ...steps.map((step) => {
        const li = document.createElement("li");
        li.className = `apps__step${step.done ? " is-done" : ""}${step.cancelled ? " is-cancelled" : ""}`;
        li.textContent = step.text;
        return li;
      })
    );

    dFields.replaceChildren();
    app.fields
      .filter(([, value]) => value)
      .forEach(([label, value]) => {
        const dt = document.createElement("dt");
        dt.textContent = label;
        const dd = document.createElement("dd");
        dd.textContent = value;
        dFields.append(dt, dd);
      });

    dWhatsapp.href = whatsappLink(`${app.summary}\nНомер заявки: ${app.id}`);
    dCancel.hidden = app.status === "cancelled";

    listView.hidden = true;
    detailView.hidden = false;
    backBtn.focus();
  };

  const showList = () => {
    currentId = null;
    renderList();
    detailView.hidden = true;
    listView.hidden = false;
  };

  const open = (id) => {
    lastFocused = document.activeElement;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    if (id) {
      renderList();
      showDetail(id);
    } else {
      showList();
      closeBtn.focus();
    }
  };

  const close = () => {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
  };

  addApplication = ({ id, type, title, delivery, summary, fields }) => {
    const app = {
      id: id || makeApplicationId(),
      type,
      title,
      delivery,
      summary,
      fields,
      status: delivery === "sent" ? "new" : "pending",
      createdAt: new Date().toISOString(),
    };
    save([app, ...load()].slice(0, 30));
    updateCount();
    renderList();
    return app;
  };

  openApplication = open;

  dCancel.addEventListener("click", () => {
    if (!currentId || !window.confirm("Отменить эту заявку?")) return;
    const apps = load().map((a) =>
      a.id === currentId ? { ...a, status: "cancelled", cancelledAt: new Date().toISOString() } : a
    );
    save(apps);
    updateCount();
    showDetail(currentId);
  });

  openBtn.addEventListener("click", () => open());
  closeBtn.addEventListener("click", close);
  backBtn.addEventListener("click", () => {
    showList();
    closeBtn.focus();
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  modal.querySelectorAll("[data-apps-go]").forEach((link) => link.addEventListener("click", close));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("is-open")) close();
  });

  updateCount();
  renderList();
}

/* ---------- Окно «Спасибо» ---------- */
let showSuccess = () => {};

function initModal() {
  const modal = document.getElementById("successModal");
  const title = document.getElementById("modalTitle");
  const text = document.getElementById("modalText");
  const note = document.getElementById("modalNote");
  const whatsapp = document.getElementById("modalWhatsapp");
  const okBtn = document.getElementById("modalOk");
  const closeBtn = document.getElementById("modalClose");
  const viewAppBtn = document.getElementById("modalViewApp");
  let lastFocused = null;
  let currentAppId = null;

  showSuccess = ({ heading, message, status, summary, appId }) => {
    lastFocused = document.activeElement;
    currentAppId = appId || null;
    viewAppBtn.hidden = !currentAppId;
    title.textContent = heading;
    text.textContent = currentAppId ? `${message} Номер заявки: ${currentAppId}.` : message;
    const offline = status === "offline";
    note.hidden = !offline;
    note.textContent = offline
      ? "Онлайн-отправка ещё не подключена, поэтому продублируйте заявку в WhatsApp — текст уже заполнен."
      : "";
    whatsapp.hidden = !offline;
    whatsapp.href = whatsappLink(summary);
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    (offline ? whatsapp : okBtn).focus();
  };

  const close = () => {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastFocused) lastFocused.focus();
  };

  okBtn.addEventListener("click", close);
  closeBtn.addEventListener("click", close);
  viewAppBtn.addEventListener("click", () => {
    const id = currentAppId;
    close();
    if (id) openApplication(id);
  });
  whatsapp.addEventListener("click", () => setTimeout(close, 300));
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && modal.classList.contains("is-open")) close();
  });
}

/* ---------- Общие помощники валидации ---------- */
function showFieldError(input, errorEl, text) {
  errorEl.textContent = text;
  if (input) {
    input.classList.add("is-invalid");
    input.setAttribute("aria-invalid", "true");
  }
}

function clearFieldError(input, errorEl) {
  errorEl.textContent = "";
  if (input) {
    input.classList.remove("is-invalid");
    input.removeAttribute("aria-invalid");
  }
}

function phoneProblem(value) {
  const digits = getPhoneDigits(value);
  if (digits.length === 0) return "Пожалуйста, введите номер телефона";
  if (digits.length < 10) return `Введите номер полностью — не хватает ${10 - digits.length} цифр`;
  return "";
}

function setSubmitting(button, isSubmitting, label) {
  button.disabled = isSubmitting;
  button.setAttribute("aria-busy", String(isSubmitting));
  button.textContent = isSubmitting ? "Отправка..." : label;
}

/* ---------- Анкета выгульщика ---------- */
function initWalkerForm() {
  const form = document.getElementById("walkerForm");
  const status = document.getElementById("walkerStatus");
  const submitBtn = form.querySelector("button[type='submit']");
  const submitLabel = submitBtn.textContent;
  const f = {
    name: document.getElementById("wName"),
    age: document.getElementById("wAge"),
    phone: document.getElementById("wPhone"),
    district: document.getElementById("wDistrict"),
    experience: document.getElementById("wExperience"),
    about: document.getElementById("wAbout"),
    consent: document.getElementById("wConsent"),
  };
  const err = {
    name: document.getElementById("wNameError"),
    age: document.getElementById("wAgeError"),
    phone: document.getElementById("wPhoneError"),
    district: document.getElementById("wDistrictError"),
    sizes: document.getElementById("wSizesError"),
    days: document.getElementById("wDaysError"),
    consent: document.getElementById("wConsentError"),
  };
  const checked = (name) =>
    Array.from(form.querySelectorAll(`input[name='${name}']:checked`)).map((i) => i.value);

  const rules = {
    name: () => (f.name.value.trim().length < 2 ? "Введите имя и фамилию" : ""),
    age: () => {
      const age = Number(f.age.value);
      if (!f.age.value) return "Укажите возраст";
      return age < 18 || age > 75 ? "Работаем с кандидатами от 18 до 75 лет" : "";
    },
    phone: () => phoneProblem(f.phone.value),
    district: () => (f.district.value.trim() ? "" : "Укажите район или ближайшее метро"),
    sizes: () => (checked("sizes").length ? "" : "Выберите хотя бы один вариант"),
    days: () => (checked("days").length ? "" : "Отметьте хотя бы один день"),
    consent: () => (f.consent.checked ? "" : "Нужно ваше согласие, чтобы отправить анкету"),
  };

  const validate = (key) => {
    const problem = rules[key]();
    const input = f[key] || null;
    if (problem) showFieldError(input, err[key], problem);
    else clearFieldError(input, err[key]);
    return !problem;
  };

  Object.keys(rules).forEach((key) => {
    const targets = f[key] ? [f[key]] : form.querySelectorAll(`input[name='${key}']`);
    targets.forEach((el) =>
      el.addEventListener(el.type === "checkbox" ? "change" : "input", () => {
        if (err[key].textContent) validate(key);
      })
    );
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "";

    const invalid = Object.keys(rules).filter((key) => !validate(key));
    if (invalid.length) {
      const first = invalid[0];
      (f[first] || form.querySelector(`input[name='${first}']`)).focus();
      return;
    }

    const payload = {
      type: "walker",
      name: f.name.value.trim(),
      age: Number(f.age.value),
      phone: f.phone.value.trim(),
      district: f.district.value.trim(),
      experience: f.experience.value,
      sizes: checked("sizes"),
      days: checked("days"),
      about: f.about.value.trim(),
      consent: f.consent.checked,
      website: form.elements.website.value,
    };

    const summary = [
      "Анкета выгульщика DogWalk",
      `Имя: ${payload.name}, ${payload.age} лет`,
      `Телефон: ${payload.phone}`,
      `Район: ${payload.district}`,
      `Опыт: ${payload.experience}`,
      `Собаки: ${payload.sizes.join(", ")}`,
      `Дни: ${payload.days.join(", ")}`,
      payload.about ? `О себе: ${payload.about}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const id = makeApplicationId();
    const title = "Анкета выгульщика";
    const fields = [
      ["Имя", `${payload.name}, ${payload.age} лет`],
      ["Телефон", payload.phone],
      ["Район", payload.district],
      ["Опыт", payload.experience],
      ["Собаки", payload.sizes.join(", ")],
      ["Дни", payload.days.join(", ")],
      ["О себе", payload.about],
    ];

    setSubmitting(submitBtn, true, submitLabel);
    try {
      const result = await sendPayload(payload, { id, title, fields });
      const app = addApplication({
        id,
        type: "walker",
        title,
        delivery: result,
        summary,
        fields,
      });
      form.reset();
      showSuccess({
        heading: "Анкета принята!",
        message: "Позвоним в течение 2 дней и пригласим на собеседование.",
        status: result,
        summary,
        appId: app.id,
      });
    } catch (error) {
      status.textContent = `${error.message}. Попробуйте ещё раз или позвоните нам.`;
    } finally {
      setSubmitting(submitBtn, false, submitLabel);
    }
  });
}

/* ---------- Фильтр и выбор выгульщика ---------- */
function initTeam() {
  const chips = document.querySelectorAll(".team__filters .chip");
  const cards = document.querySelectorAll(".walker");
  const empty = document.getElementById("teamEmpty");

  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      const filter = chip.dataset.filter;
      chips.forEach((c) => {
        const active = c === chip;
        c.classList.toggle("is-active", active);
        c.setAttribute("aria-pressed", String(active));
      });
      let shown = 0;
      cards.forEach((card) => {
        const match = filter === "all" || card.dataset.tags.split(" ").includes(filter);
        card.hidden = !match;
        if (match) shown += 1;
      });
      empty.hidden = shown > 0;
    })
  );

  document.querySelectorAll("[data-walker]").forEach((button) =>
    button.addEventListener("click", () => {
      const message = document.getElementById("message");
      message.value = `Хочу, чтобы с собакой гулял(а) ${button.dataset.walker}. ${message.value}`.trim();
      goToForm();
    })
  );
}

/* ---------- Проверка района ---------- */
function initZone() {
  const input = document.getElementById("zoneInput");
  const button = document.getElementById("zoneCheck");
  const result = document.getElementById("zoneResult");
  const NEAR = ["химки", "мытищи", "красногорск", "люберцы", "балашиха", "реутов", "одинцово", "котельники", "долгопрудный"];
  const FAR = ["зеленоград", "подольск", "щёлково", "щелково", "пушкино", "королёв", "королев", "домодедово"];
  const known = Array.from(document.querySelectorAll("#zoneList option")).map((o) => o.value.toLowerCase());

  const check = () => {
    const value = input.value.trim().toLowerCase();
    result.className = "zone__result";
    if (!value) {
      result.textContent = "Введите район или станцию метро";
      result.classList.add("is-warn");
      return;
    }
    if (NEAR.some((n) => value.includes(n))) {
      result.textContent = "Приедем! Выезд за МКАД — +200₽ к прогулке.";
      result.classList.add("is-ok");
    } else if (FAR.some((n) => value.includes(n))) {
      result.textContent = "Далековато, но попробуем подобрать выгульщика рядом — оставьте заявку.";
      result.classList.add("is-warn");
    } else {
      const exact = known.includes(value);
      result.textContent = exact
        ? "Отлично, работаем в вашем районе без доплаты!"
        : "Внутри МКАД выезжаем без доплаты. Точно подтвердим при звонке.";
      result.classList.add("is-ok");
    }
  };

  button.addEventListener("click", check);
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    check();
  });
}

/* ---------- Маска телефона +7 (XXX) XXX-XX-XX ---------- */
function getPhoneDigits(value) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("7") || digits.startsWith("8")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

function formatPhone(digits) {
  if (!digits) return "+7 (";
  let result = `+7 (${digits.slice(0, 3)}`;
  if (digits.length >= 3) result += ")";
  if (digits.length > 3) result += ` ${digits.slice(3, 6)}`;
  if (digits.length > 6) result += `-${digits.slice(6, 8)}`;
  if (digits.length > 8) result += `-${digits.slice(8, 10)}`;
  return result;
}

function initPhoneMask(input) {
  if (!input) return;
  let prevDigits = "";

  input.addEventListener("focus", () => {
    if (!input.value) input.value = "+7 (";
  });

  input.addEventListener("blur", () => {
    if (getPhoneDigits(input.value) === "") input.value = "";
  });

  input.addEventListener("input", (event) => {
    let digits = getPhoneDigits(input.value);
    /* Стёрли только скобку/дефис — стираем и цифру перед ним */
    if (event.inputType === "deleteContentBackward" && digits === prevDigits) {
      digits = digits.slice(0, -1);
    }
    input.value = formatPhone(digits);
    prevDigits = digits;
  });

  input.addEventListener("paste", (event) => {
    event.preventDefault();
    const pasted = (event.clipboardData || window.clipboardData).getData("text");
    prevDigits = getPhoneDigits(pasted);
    input.value = formatPhone(prevDigits);
    input.dispatchEvent(new Event("change"));
  });
}

/* ---------- Мобильная кнопка «Бесплатное знакомство» ---------- */
function initStickyCta() {
  const cta = document.getElementById("stickyCta");
  const hero = document.getElementById("home");
  const contacts = document.getElementById("contacts");

  const update = () => {
    const pastHero = window.scrollY > hero.offsetHeight - 100;
    const atContacts = contacts.getBoundingClientRect().top < window.innerHeight;
    cta.classList.toggle("is-visible", pastHero && !atContacts);
  };
  update();
  window.addEventListener("scroll", update, { passive: true });
}

/* ---------- Галерея и лайтбокс ---------- */
function initGallery() {
  const items = Array.from(document.querySelectorAll(".gallery__item"));
  const lightbox = document.getElementById("lightbox");
  const img = document.getElementById("lightboxImg");
  const caption = document.getElementById("lightboxCaption");
  const closeBtn = lightbox.querySelector("[data-lb-close]");
  let current = 0;
  let lastFocused = null;

  const show = (index) => {
    current = (index + items.length) % items.length;
    const source = items[current].querySelector("img");
    img.src = source.src;
    img.alt = source.alt;
    caption.textContent = items[current].querySelector(".gallery__caption").textContent;
  };

  const open = (index) => {
    lastFocused = document.activeElement;
    show(index);
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    closeBtn.focus();
  };

  const close = () => {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastFocused) lastFocused.focus();
  };

  items.forEach((item, index) => item.addEventListener("click", () => open(index)));
  closeBtn.addEventListener("click", close);
  lightbox.querySelector("[data-lb-prev]").addEventListener("click", () => show(current - 1));
  lightbox.querySelector("[data-lb-next]").addEventListener("click", () => show(current + 1));
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) close();
  });

  document.addEventListener("keydown", (event) => {
    if (!lightbox.classList.contains("is-open")) return;
    if (event.key === "Escape") close();
    if (event.key === "ArrowLeft") show(current - 1);
    if (event.key === "ArrowRight") show(current + 1);
  });

  let touchX = 0;
  lightbox.addEventListener("touchstart", (e) => (touchX = e.touches[0].clientX), { passive: true });
  lightbox.addEventListener("touchend", (e) => {
    const diff = e.changedTouches[0].clientX - touchX;
    if (Math.abs(diff) > 50) show(diff < 0 ? current + 1 : current - 1);
  });
}

/* ---------- Калькулятор стоимости ---------- */
function initCalculator() {
  const PRICES = { walk: 500, stay: 1200, extra: 300 };
  const amount = document.getElementById("calcAmount");
  const dogs = document.getElementById("calcDogs");
  const extra = document.getElementById("calcExtra");
  const amountLabel = document.getElementById("calcAmountLabel");
  const amountValue = document.getElementById("calcAmountValue");
  const dogsValue = document.getElementById("calcDogsValue");
  const period = document.getElementById("calcPeriod");
  const total = document.getElementById("calcTotal");
  const note = document.getElementById("calcNote");
  const radios = document.querySelectorAll("input[name='calcService']");
  const formatter = new Intl.NumberFormat("ru-RU");
  let summary = "";

  const getService = () => document.querySelector("input[name='calcService']:checked").value;

  const update = () => {
    const service = getService();
    const count = Number(amount.value);
    const dogCount = Number(dogs.value);
    /* Каждая следующая собака — за полцены */
    const dogFactor = 1 + (dogCount - 1) * 0.5;
    let sum = PRICES[service] * count * dogFactor;
    if (extra.checked) sum += PRICES.extra * count;

    if (service === "walk") {
      amountLabel.textContent = "Прогулок в неделю";
      period.textContent = "Итого за неделю";
    } else {
      amountLabel.textContent = "Количество суток";
      period.textContent = `Итого за ${count} сут.`;
    }

    amountValue.textContent = count;
    dogsValue.textContent = dogCount;
    total.textContent = `${formatter.format(Math.round(sum))}₽`;
    note.textContent = count >= 10 ? "Скидка 10% по абонементу — уточним при звонке" : "Каждая следующая собака — со скидкой 50%";

    summary = `Расчёт: ${service === "walk" ? "выгул" : "передержка"}, ${count} ${
      service === "walk" ? "прогулок/нед." : "сут."
    }, собак: ${dogCount}${extra.checked ? ", + кормление" : ""} — ${total.textContent}. `;
  };

  [amount, dogs, extra, ...radios].forEach((el) => el.addEventListener("input", update));
  update();

  document.getElementById("calcApply").addEventListener("click", () => {
    document.getElementById("service").value = getService() === "walk" ? "Выгул" : "Передержка";
    document.getElementById("message").value = summary;
    goToForm();
  });
}

function goToForm() {
  document.getElementById("contacts").scrollIntoView({ behavior: "smooth" });
  setTimeout(() => document.getElementById("name").focus({ preventScroll: true }), 600);
}

/* ---------- Тёмная тема ---------- */
function initTheme() {
  const toggle = document.getElementById("themeToggle");
  const root = document.documentElement;
  const STORAGE_KEY = "dogwalk-theme";

  const readTheme = () => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      return null;
    }
  };

  const saveTheme = (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (error) {
      /* localStorage недоступен — тема просто не запомнится */
    }
  };

  const applyTheme = (theme) => {
    root.setAttribute("data-theme", theme);
    toggle.textContent = theme === "dark" ? "☀️" : "🌙";
    toggle.setAttribute(
      "aria-label",
      theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"
    );
  };

  applyTheme(readTheme() === "dark" ? "dark" : "light");

  toggle.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    saveTheme(next);
  });
}

/* ---------- Бургер-меню ---------- */
function initBurger() {
  const burger = document.getElementById("burger");
  const nav = document.getElementById("nav");

  const close = () => {
    burger.classList.remove("is-open");
    nav.classList.remove("is-open");
    burger.setAttribute("aria-expanded", "false");
  };

  burger.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is-open");
    burger.classList.toggle("is-open", isOpen);
    burger.setAttribute("aria-expanded", String(isOpen));
  });

  nav.querySelectorAll(".nav__link").forEach((link) => {
    link.addEventListener("click", close);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 820) close();
  });
}

/* ---------- Тень хедера ---------- */
function initHeaderShadow() {
  const header = document.querySelector(".header");
  const update = () => header.classList.toggle("is-scrolled", window.scrollY > 10);
  update();
  window.addEventListener("scroll", update, { passive: true });
}

/* ---------- Подсветка активного пункта меню ---------- */
function initActiveNav() {
  const links = document.querySelectorAll(".nav__link");
  const sections = document.querySelectorAll("main section[id]");

  const setActive = (id) => {
    links.forEach((link) => {
      const isActive = link.getAttribute("href") === `#${id}`;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "true");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );

  sections.forEach((section) => observer.observe(section));
}

/* ---------- Появление секций ---------- */
function initReveal() {
  const items = document.querySelectorAll(".reveal");

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );

  items.forEach((item) => observer.observe(item));
}

/* ---------- Кнопка «Наверх» ---------- */
function initToTop() {
  const button = document.getElementById("toTop");

  const update = () => button.classList.toggle("is-visible", window.scrollY > 300);
  update();
  window.addEventListener("scroll", update, { passive: true });

  button.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

/* ---------- Карусель отзывов ---------- */
function initCarousel() {
  const carousel = document.getElementById("reviews-carousel");
  const track = carousel.querySelector(".carousel__track");
  const slides = carousel.querySelectorAll(".review");
  const dotsWrap = carousel.querySelector(".carousel__dots");
  const prevBtn = carousel.querySelector("[data-carousel-prev]");
  const nextBtn = carousel.querySelector("[data-carousel-next]");
  const INTERVAL = 5000;

  let current = 0;
  let timerId = null;

  slides.forEach((slide) => {
    const rating = Number(slide.dataset.rating) || 5;
    const stars = slide.querySelector(".review__stars");
    stars.textContent = "★".repeat(rating) + "☆".repeat(5 - rating);
    stars.setAttribute("aria-label", `Оценка ${rating} из 5`);
  });

  const dots = Array.from(slides).map((_, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "carousel__dot";
    dot.setAttribute("aria-label", `Показать отзыв ${index + 1}`);
    dot.addEventListener("click", () => {
      goTo(index);
      restart();
    });
    dotsWrap.appendChild(dot);
    return dot;
  });

  function goTo(index) {
    current = (index + slides.length) % slides.length;
    track.style.transform = `translateX(-${current * 100}%)`;
    dots.forEach((dot, i) => dot.classList.toggle("is-active", i === current));
    slides.forEach((slide, i) => slide.setAttribute("aria-hidden", String(i !== current)));
  }

  function start() {
    stop();
    timerId = setInterval(() => goTo(current + 1), INTERVAL);
  }

  function stop() {
    if (timerId) clearInterval(timerId);
    timerId = null;
  }

  function restart() {
    start();
  }

  prevBtn.addEventListener("click", () => {
    goTo(current - 1);
    restart();
  });

  nextBtn.addEventListener("click", () => {
    goTo(current + 1);
    restart();
  });

  carousel.addEventListener("mouseenter", stop);
  carousel.addEventListener("mouseleave", start);
  carousel.addEventListener("focusin", stop);
  carousel.addEventListener("focusout", start);

  let touchStartX = 0;
  carousel.addEventListener(
    "touchstart",
    (event) => {
      touchStartX = event.touches[0].clientX;
      stop();
    },
    { passive: true }
  );
  carousel.addEventListener("touchend", (event) => {
    const diff = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 50) goTo(diff < 0 ? current + 1 : current - 1);
    start();
  });

  goTo(0);
  start();
}

/* ---------- Кнопки «Выбрать» в ценах ---------- */
function initPriceButtons() {
  const message = document.getElementById("message");

  document.querySelectorAll("[data-plan]").forEach((button) => {
    button.addEventListener("click", () => {
      const plan = button.dataset.plan;
      message.value = `Интересует тариф: ${plan}. `;
      document.getElementById("service").value = plan.startsWith("Передержка")
        ? "Передержка"
        : plan.startsWith("Доп")
          ? "Кормление и уход"
          : "Выгул";
      goToForm();
    });
  });
}

/* ---------- Форма заявки ---------- */
function initForm() {
  const form = document.getElementById("requestForm");
  const nameInput = document.getElementById("name");
  const phoneInput = document.getElementById("phone");
  const nameError = document.getElementById("nameError");
  const phoneError = document.getElementById("phoneError");
  const showError = (input, errorEl, text) => {
    errorEl.textContent = text;
    input.classList.add("is-invalid");
    input.setAttribute("aria-invalid", "true");
  };

  const clearError = (input, errorEl) => {
    errorEl.textContent = "";
    input.classList.remove("is-invalid");
    input.removeAttribute("aria-invalid");
  };

  const validateName = () => {
    if (nameInput.value.trim() === "") {
      showError(nameInput, nameError, "Пожалуйста, введите ваше имя");
      return false;
    }
    clearError(nameInput, nameError);
    return true;
  };

  const emailInput = document.getElementById("email");
  const emailError = document.getElementById("emailError");
  const consentInput = document.getElementById("consent");
  const consentError = document.getElementById("consentError");
  const dateInput = document.getElementById("date");
  dateInput.min = new Date().toISOString().slice(0, 10);

  const validatePhone = () => {
    const digits = getPhoneDigits(phoneInput.value);

    if (digits.length === 0) {
      showError(phoneInput, phoneError, "Пожалуйста, введите номер телефона");
      return false;
    }

    if (digits.length < 10) {
      showError(phoneInput, phoneError, `Введите номер полностью — не хватает ${10 - digits.length} цифр`);
      return false;
    }

    clearError(phoneInput, phoneError);
    return true;
  };

  const validateEmail = () => {
    const value = emailInput.value.trim();
    if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      showError(emailInput, emailError, "Проверьте адрес email");
      return false;
    }
    clearError(emailInput, emailError);
    return true;
  };

  const validateConsent = () => {
    if (!consentInput.checked) {
      showError(consentInput, consentError, "Нужно ваше согласие, чтобы отправить заявку");
      return false;
    }
    clearError(consentInput, consentError);
    return true;
  };

  nameInput.addEventListener("input", () => {
    if (nameInput.classList.contains("is-invalid")) validateName();
  });

  phoneInput.addEventListener("input", () => {
    if (phoneInput.classList.contains("is-invalid")) validatePhone();
  });

  emailInput.addEventListener("input", () => {
    if (emailInput.classList.contains("is-invalid")) validateEmail();
  });

  consentInput.addEventListener("change", validateConsent);

  const formStatus = document.getElementById("formStatus");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    formStatus.textContent = "";

    const checks = [
      [validateName(), nameInput],
      [validatePhone(), phoneInput],
      [validateEmail(), emailInput],
      [validateConsent(), consentInput],
    ];
    const firstInvalid = checks.find(([isValid]) => !isValid);
    if (firstInvalid) {
      firstInvalid[1].focus();
      return;
    }

    const submitBtn = form.querySelector("button[type='submit']");
    setSubmitting(submitBtn, true, "Отправить");

    const payload = {
      name: nameInput.value.trim(),
      phone: phoneInput.value.trim(),
      email: emailInput.value.trim(),
      dog: document.getElementById("dog").value.trim(),
      service: document.getElementById("service").value,
      date: dateInput.value,
      message: document.getElementById("message").value.trim(),
      consent: consentInput.checked,
      website: form.elements.website.value,
    };

    const summary = [
      "Заявка DogWalk",
      `Имя: ${payload.name}`,
      `Телефон: ${payload.phone}`,
      payload.email ? `Email: ${payload.email}` : "",
      payload.dog ? `Собака: ${payload.dog}` : "",
      `Услуга: ${payload.service}`,
      payload.date ? `Дата: ${payload.date.split("-").reverse().join(".")}` : "",
      payload.message ? `Сообщение: ${payload.message}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const id = makeApplicationId();
    const title = payload.service || "Заявка на прогулку";
    const fields = [
      ["Имя", payload.name],
      ["Телефон", payload.phone],
      ["Email", payload.email],
      ["Собака", payload.dog],
      ["Услуга", payload.service],
      ["Дата", payload.date ? payload.date.split("-").reverse().join(".") : ""],
      ["Сообщение", payload.message],
    ];

    try {
      const result = await sendPayload(payload, { id, title, fields });
      const app = addApplication({
        id,
        type: "walk",
        title,
        delivery: result,
        summary,
        fields,
      });
      form.reset();
      showSuccess({
        heading: "Спасибо!",
        message: "Мы свяжемся с вами в течение 15 минут.",
        status: result,
        summary,
        appId: app.id,
      });
    } catch (error) {
      formStatus.textContent = `${error.message}. Попробуйте ещё раз или позвоните нам.`;
    } finally {
      setSubmitting(submitBtn, false, "Отправить");
    }
  });
}

/* ---------- Год в футере ---------- */
function setYear() {
  document.getElementById("year").textContent = new Date().getFullYear();
}
