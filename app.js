Object.assign(paths, {
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',
  bookmark: '<path d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5L5 21Z"/>',
  history: '<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
  settings:
    '<circle cx="12" cy="12" r="3.3"/><path d="M9.3 4.1 10 2h4l.7 2.1 2.5 1.5 2.2-.5 2 3.5-1.6 1.7v3.4l1.6 1.7-2 3.5-2.2-.5-2.5 1.5L14 22h-4l-.7-2.1-2.5-1.5-2.2.5-2-3.5 1.6-1.7v-3.4L2.6 8.6l2-3.5 2.2.5Z"/>',
  next: '<path d="M5 5v14l11-7z" fill="currentColor"/><path d="M19 5v14"/>',
  prev: '<path d="M19 5v14L8 12z" fill="currentColor"/><path d="M5 5v14"/>',
  wide: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9v6m12-6v6"/>',
  rewind: '<path d="M4 10a8.5 8.5 0 1 1 0 5M4 4v6h6"/>',
});
const $ = (s) => document.querySelector(s),
  modal = $("dialog"),
  all = episodes.map(([s, n, title, sec, id], k) => ({
    s,
    n,
    title,
    sec,
    id,
    k,
  })),
  seasons = [1, 2, 3, 4, 5, 6, 7];
const prefs = {
  season: 1,
  view: "grid",
  favs: [],
  seen: {},
  auto: true,
  resume: true,
  hd: true,
  wide: false,
};
const key = "tmnt03-v1";
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem(key)));
} catch {}
const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify(prefs));
  } catch {}
};
let page,
  current,
  queueSeason,
  loadTimer,
  toastTimer,
  playing = false,
  position = 0,
  duration = 0,
  ended = false,
  ready = false,
  ad = false;
const tabs = [
  ["home", "Серии", "home"],
  ["fav", "Избранное", "bookmark"],
  ["history", "История", "history"],
];
const label = (e) => e.s + " сезон · " + e.n + " серия";
const link = (e) => "#s" + e.s + "e" + e.n;
const hint = (t) => {
  clearTimeout(toastTimer);
  $(".toast").textContent = t;
  $(".toast").classList.add("show");
  toastTimer = setTimeout(() => $(".toast").classList.remove("show"), 2100);
};
const ib = (cmd, img, name, cls = "", size = 21) =>
  `<button class="icon ${cls}" data-cmd="${cmd}" title="${name}" aria-label="${name}">${icon(img, size)}</button>`;
const isFav = (e) => prefs.favs.includes(e.k);
const mark = (e, cls = "mark") =>
  ib(
    "fav:" + e.k,
    "bookmark",
    isFav(e) ? "Убрать из избранного" : "В избранное",
    cls + (isFav(e) ? " selected" : ""),
    20,
  );
const watched = () =>
  Object.keys(prefs.seen)
    .map((k) => all[k])
    .filter(Boolean)
    .sort((a, b) => prefs.seen[b.k].at - prefs.seen[a.k].at);
const bar = (e) => {
  let rec = prefs.seen[e.k];
  return rec
    ? `<span class="progress" style="width:${rec.done ? 100 : Math.min(100, (rec.t / e.sec) * 100)}%"></span>`
    : "";
};
const cover = (e, small = false) =>
  `<div class="cover"><img loading="lazy" src="assets/${e.k}.jpg" alt="">${small ? "" : '<span class="badge">' + (page === "home" ? "" : e.s + " сезон · ") + e.n + ' серия</span><span class="clock">' + time(e.sec) + "</span>"}<span class="play icon">${icon("play", 26)}</span>${bar(e)}</div>`;
const mini = (e) =>
  `<a class="mini ${e === current ? "now" : ""}" href="${link(e)}">${cover(e, true)}<div><span class="sub">${label(e)} · ${time(e.sec)}</span>${esc(e.title)}</div></a>`;
const toggle = (name, title) =>
  `<div class="line">${title}<button class="switch" role="switch" aria-label="${title}" aria-checked="${prefs[name]}" data-cmd="toggle:${name}"></button></div>`;
$(".tools").innerHTML =
  ib("search", "search", "Поиск серий") +
  ib("settings", "settings", "Настройки");
function render() {
  let slug = location.hash.slice(1) || "home";
  current = all.find((e) => link(e) === location.hash);
  page = current ? "watch" : tabs.some((t) => t[0] === slug) ? slug : "home";
  if (modal.open) modal.close();
  clearTimeout(loadTimer);
  $("nav").innerHTML = tabs
    .map(
      ([id, text, i]) =>
        `<a class="${id === page ? "active" : ""}" href="#${id}">${icon(i, 19)}${text}</a>`,
    )
    .join("");
  document.body.classList.toggle("watch", !!current);
  $("#cinema").hidden = !current;
  $("#catalog").hidden = !!current;
  $("#cinema").replaceChildren();
  document.title =
    (current ? current.title + " · " : "") + "Черепашки-ниндзя · 2003";
  if (current) {
    prefs.season = current.s;
    save();
    openPlayer();
    return;
  }
  $("#hero").hidden = page !== "home";
  let last = watched()[0],
    next = last && prefs.seen[last.k].done ? all[last.k + 1] : last;
  $(".actions").innerHTML =
    `<a class="pill solid" href="${link(next || all[0])}">${icon("play", 24)}${next ? "Продолжить · " + next.s + "×" + next.n : "Смотреть"}</a><button class="pill glass" data-cmd="about">${icon("info", 22)}О сериале</button>`;
  cards();
}
function cards() {
  const home = page === "home",
    list = prefs.view === "list";
  const arr = home
    ? all.filter((e) => e.s === prefs.season)
    : page === "fav"
      ? prefs.favs.map((k) => all[k])
      : watched();
  $(".heading h2").textContent = home
    ? "Все серии"
    : tabs.find((t) => t[0] === page)[1];
  $("#seasons").hidden = !home;
  $("#seasons").innerHTML = seasons
    .map(
      (s) =>
        `<button data-cmd="season:${s}" aria-pressed="${s === prefs.season}" class="${s === prefs.season ? "on" : ""}">${s} сезон</button>`,
    )
    .join("");
  if (home) {
    let b = $("#seasons .on");
    $("#seasons").scrollLeft = b.offsetLeft - $("#seasons").offsetLeft - 60;
  }
  $(".view").innerHTML =
    ib("view:grid", "grid", "Плитка", list ? "" : "on", 18) +
    ib("view:list", "list", "Список", list ? "on" : "", 19);
  const root = $("#results");
  root.className = arr.length ? prefs.view : "";
  root.innerHTML =
    arr
      .map(
        (e) =>
          `<article class="card">${mark(e)}<a href="${link(e)}">${cover(e, list)}<h3>${list ? '<span class="sub">' + label(e) + " · " + time(e.sec) + "</span>" : ""}${esc(e.title)}</h3></a></article>`,
      )
      .join("") ||
    `<div class="empty"><h3>${page === "fav" ? "Пока нет избранных серий" : "Вы ещё не смотрели серии"}</h3>${page === "fav" ? "Нажмите на закладку рядом с названием серии." : "Здесь появятся серии, которые вы начали смотреть."}<a class="pill solid" href="#home">Все серии</a></div>`;
}
function show(title, html) {
  modal.innerHTML =
    '<div class="row"><h2 id="modalTitle">' +
    title +
    "</h2>" +
    ib("close", "close", "Закрыть", "glass") +
    "</div>" +
    html;
  modal.setAttribute("aria-labelledby", "modalTitle");
  if (!modal.open) modal.showModal();
}
modal.onclick = (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      modal.close();
  }
};
function search() {
  show(
    "Поиск серий",
    '<input type="search" placeholder="Название или номер, например 2×14" aria-label="Найти серию"><div id="matches"></div>',
  );
  const field = $("dialog input");
  field.focus();
  field.oninput = () => {
    let q = field.value.trim().toLowerCase().replaceAll("ё", "е"),
      pair = q.match(/^(?:s)?0*(\d)[. хx×еe:-]+0*(\d+)$/);
    const hits = all.filter((e) =>
      pair
        ? e.s == pair[1] && e.n == pair[2]
        : e.title.toLowerCase().replaceAll("ё", "е").includes(q) ||
          e.n == q ||
          e.k + 1 == q,
    );
    $("#matches").innerHTML =
      hits.map(mini).join("") ||
      "<p>Таких серий нет. Попробуйте другое название.</p>";
    $("#matches").scrollTop = 0;
  };
  field.oninput();
  field.onkeydown = (e) => {
    if (e.key === "Enter") $("#matches a")?.click();
  };
}
function settings() {
  show(
    "Настройки",
    toggle("auto", "Следующая серия автоматически") +
      toggle("resume", "Продолжать с места остановки") +
      toggle("hd", "Начинать с лучшего качества") +
      '<p>Качество можно изменить в плеере. История и избранное хранятся в этом браузере.</p><button class="pill" data-cmd="clear">Очистить историю</button>',
  );
}
function about() {
  show(
    "Черепашки-ниндзя",
    '<b>Новые приключения · 2003–2009 · 12+</b><p>Леонардо, Рафаэль, Донателло и Микеланджело выходят из подземных тоннелей Нью-Йорка. Впереди — встреча с Эйприл, война с кланом Фут и путешествия во времени.</p><p>7 сезонов · 156 серий на русском языке. Порядок серий соответствует <a target="_blank" rel="noopener" href="https://rutube.ru/plst/795465/">подборке RUTUBE</a>.</p><p>Видео воспроизводит RUTUBE. Качество зависит от серии и соединения. Возможна реклама площадки.</p><p>Иллюстрации и кадры — <a target="_blank" rel="noopener" href="https://tv.apple.com/us/show/teenage-mutant-ninja-turtles/umc.cmc.38psbylg5x0twomuhi9c0otds">Apple TV</a> и <a target="_blank" rel="noopener" href="https://www.tvmaze.com/shows/736/teenage-mutant-ninja-turtles">TVmaze</a>.</p>',
  );
}
function queue() {
  $("#queue").innerHTML = all
    .filter((e) => e.s === queueSeason)
    .map(mini)
    .join("");
  const now = $("#queue .now");
  if (now) $("#queue").scrollTop = now.offsetTop - 8;
}
function openPlayer() {
  const e = current,
    k = e.k;
  queueSeason = e.s;
  $("#cinema").className = "wrap" + (prefs.wide ? " wide" : "");
  $("#cinema").innerHTML =
    `<div class="screen"><div class="panel"><div id="frame"></div><div id="notice" hidden></div>
 <div class="row title"><div><div class="sub">${label(e)}</div><h2>${esc(e.title)}</h2></div><div class="pair end">${mark(e, "glass")}${ib("wide", "wide", "Режим кинотеатра", "glass expand")}</div></div>
 <div class="row controls">
 ${k ? '<a class="icon glass" href="' + link(all[k - 1]) + '" aria-label="Предыдущая серия" title="Предыдущая серия">' + icon("prev", 19) + "</a>" : ""}
 ${ib("restart", "rewind", "С начала", "glass")}
 ${all[k + 1] ? '<a class="pill solid" href="' + link(all[k + 1]) + '">Следующая ' + icon("next", 17) + "</a>" : ""}
 ${toggle("auto", "Автопереход")}</div>
 <div class="row links"><button data-cmd="reload">Перезагрузить плеер</button><a target="_blank" rel="noopener" href="https://rutube.ru/video/${e.id}/">Открыть на RUTUBE</a></div>
 </div><aside><div class="row"><h3>Серии</h3><select aria-label="Сезон">${seasons.map((s) => '<option value="' + s + '" ' + (s === e.s ? "selected" : "") + ">" + s + " сезон</option>").join("")}</select></div><div id="queue"></div></aside></div>`;
  $("aside select").onchange = (ev) => {
    queueSeason = +ev.target.value;
    queue();
  };
  queue();
  loadVideo();
}
function loadVideo(reset = false, retry = false) {
  const e = current,
    rec = prefs.seen[e.k];
  position = !reset && prefs.resume && rec && !rec.done ? rec.t : 0;
  playing = ended = ready = ad = false;
  duration = e.sec;
  const params = new URLSearchParams({
    autoplay: "true",
    skinColor: "aff450",
    q: prefs.hd ? "1080" : "auto",
  });
  if (position > 0) params.set("t", Math.floor(position));
  $("#notice").hidden = true;
  $("#frame").innerHTML =
    `<iframe title="${esc(e.title)}" allowfullscreen allow="autoplay; fullscreen; picture-in-picture; encrypted-media" src="https://rutube.ru/play/embed/${e.id}?${params}"></iframe><div class="loading" style="--poster:url(assets/${e.k}.jpg)">${retry ? "Повторное подключение…" : "Загрузка серии…"}</div>`;
  clearTimeout(loadTimer);
  loadTimer = setTimeout(
    () => {
      if (!ready) {
        if (retry) failure();
        else loadVideo(reset, true);
      }
    },
    retry ? 14000 : 11000,
  );
}
function failure() {
  $(".loading")?.remove();
  $("#notice").hidden = false;
  $("#notice").innerHTML =
    'Плеер не ответил. <button data-cmd="reload">Повторить загрузку</button>';
}
function send(type, data = {}) {
  $("#frame iframe")?.contentWindow.postMessage(
    JSON.stringify({ type: "player:" + type, data }),
    "https://rutube.ru",
  );
}
function remember(done = false) {
  prefs.seen[current.k] = { t: Math.floor(position), at: Date.now(), done };
  save();
}
function finish() {
  if (ended || ad) return;
  ended = true;
  playing = false;
  remember(true);
  const next = all[current.k + 1];
  clearTimeout(loadTimer);
  $("#frame").innerHTML =
    '<div class="finished"><p>Серия просмотрена</p><button class="pill solid" data-cmd="restart">Смотреть ещё раз</button></div>';
  if (prefs.auto && next) location.replace(link(next));
  else queue();
}
window.addEventListener("message", (ev) => {
  if (
    !current ||
    ev.origin !== "https://rutube.ru" ||
    ev.source !== $("#frame iframe")?.contentWindow
  )
    return;
  let msg;
  try {
    msg = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
  } catch {
    return;
  }
  const { type, data: d = {} } = msg || {};
  if (!d) return;
  switch (type) {
    case "player:ready":
    case "player:canPlay":
      ready = true;
      $(".loading")?.remove();
      $("#notice").hidden = true;
      break;
    case "player:rollState":
      ad = d.state === "play";
      break;
    case "player:qualityList":
      if (prefs.hd && d.list?.length)
        send("changeQuality", { quality: String(Math.max(...d.list)) });
      break;
    case "player:error":
      failure();
      break;
    case "player:changeState":
      if (ad) return;
      if (d.state === "playing") {
        ready = true;
        $(".loading")?.remove();
        playing = true;
        ended = false;
        $("#notice").hidden = true;
        remember();
      }
      if (d.state === "paused" || d.state === "pause") playing = false;
      if (["stopped", "ended", "completed"].includes(d.state)) finish();
      break;
    case "player:playEnd":
    case "player:ended":
      if (position > duration - 8) finish();
      break;
    case "player:currentTime":
      if (ad || ended || !Number.isFinite(d.time)) return;
      if (d.duration > 0) duration = d.duration;
      if (d.time < 1 && position > 3 && !playing) return;
      const prev = position;
      position = d.time;
      if (playing && Math.floor(position) !== Math.floor(prev))
        remember(position >= duration - 2);
      break;
  }
});
document.addEventListener("click", (ev) => {
  const a = ev.target.closest("a");
  if (a?.hash && a.origin === location.origin) {
    if (modal.open) modal.close();
    if (a.hash === location.hash) {
      ev.preventDefault();
      scrollTo(0, 0);
    }
  }
  const b = ev.target.closest("[data-cmd]");
  if (!b) return;
  const [cmd, arg] = b.dataset.cmd.split(":");
  switch (cmd) {
    case "season":
      prefs.season = +arg;
      save();
      cards();
      break;
    case "view":
      prefs.view = arg;
      save();
      cards();
      break;
    case "fav": {
      const e = all[arg];
      prefs.favs = isFav(e)
        ? prefs.favs.filter((k) => k !== e.k)
        : [e.k, ...prefs.favs];
      save();
      hint(isFav(e) ? "Добавлено в избранное" : "Удалено из избранного");
      if (current) b.outerHTML = mark(e, "glass");
      else cards();
      break;
    }
    case "search":
      search();
      break;
    case "about":
      about();
      break;
    case "settings":
      settings();
      break;
    case "close":
      modal.close();
      break;
    case "toggle":
      prefs[arg] = !prefs[arg];
      save();
      document
        .querySelectorAll('[data-cmd="toggle:' + arg + '"]')
        .forEach((el) => el.setAttribute("aria-checked", prefs[arg]));
      if (arg === "hd" && current)
        send("changeQuality", { quality: prefs.hd ? "1080" : "auto" });
      break;
    case "clear":
      show(
        "Очистить историю?",
        '<p>Сохранённые позиции просмотра будут удалены с этого устройства.</p><div class="pair"><button data-cmd="confirm" class="pill solid">Очистить</button><button data-cmd="close" class="pill">Отмена</button></div>',
      );
      break;
    case "confirm":
      prefs.seen = {};
      save();
      modal.close();
      if (!current) render();
      else queue();
      hint("История очищена");
      break;
    case "wide":
      prefs.wide = $("#cinema").classList.toggle("wide");
      save();
      queue();
      break;
    case "restart":
      if (!ready || ended) loadVideo(true);
      else {
        position = 0;
        remember();
        send("setCurrentTime", { time: 0 });
        send("play");
      }
      break;
    case "reload":
      loadVideo();
      break;
  }
});
document.addEventListener("keydown", (e) => {
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    modal.open ||
    e.target.matches("input,select,button")
  )
    return;
  if (e.key === "/") {
    e.preventDefault();
    search();
    return;
  }
  if (!current) return;
  if (e.key === "Escape") location.hash = "home";
  if (e.code === "Space") {
    e.preventDefault();
    send(playing ? "pause" : "play");
  }
  if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
    e.preventDefault();
    send("relativelySeek", { time: e.key === "ArrowRight" ? 10 : -10 });
  }
});
window.onhashchange = () => {
  render();
  scrollTo(0, 0);
};
render();
