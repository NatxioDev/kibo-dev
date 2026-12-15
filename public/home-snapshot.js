/*
 * Copia del inicio al abrir Kibo.
 *
 * Mientras el servidor arma el inicio, muestra la última copia guardada en el
 * dispositivo (la misma que usa `offline.html`) con un aviso de "Actualizando…",
 * en lugar del skeleton gris. La usan `public/launch.html` (al abrir la app
 * instalada) y `src/app/loading.tsx` (al cargar `/`). Cuando llega el inicio de
 * verdad, React reemplaza el fallback y esta copia desaparece con él.
 *
 * Se dibuja en el contenedor `[data-home-snapshot]` y oculta `[data-home-skeleton]`.
 * Base y nombres: src/features/offline/offlineSnapshotStore.ts / offlineDb.ts.
 * Archivo estático: no puede importar código de la app.
 */
(function () {
  "use strict";

  var DB_NAME = "kibo-offline";
  var STORE = "snapshot";
  var KEY = "current";
  var SNAPSHOT_VERSION = 1;
  var MASK = "••••••";
  var WAIT_FOR_CONTAINER_MS = 4000;
  // Bolivia, sin horario de verano: alcanza para saber el mes del usuario.
  var LA_PAZ_OFFSET_MS = -4 * 60 * 60 * 1000;

  if (window.__kiboHomeSnapshot) return;
  window.__kiboHomeSnapshot = true;

  // Solo la vista por defecto del inicio: es la única que se guarda.
  var params = new URLSearchParams(location.search);
  if (location.pathname !== "/" || params.has("period") || params.has("currency")) return;
  if (!("indexedDB" in window)) return;

  var CSS =
    ".kibo-snap{--ks-fg:#0b0b0f;--ks-muted:rgb(68 60 44 / .72);--ks-surface:rgb(255 255 255 / .3);" +
    "--ks-border:rgb(255 255 255 / .55);--ks-income:#17773a;--ks-expense:#b8261c;" +
    "display:flex;flex-direction:column;gap:1rem;color:var(--ks-fg)}" +
    ".dark .kibo-snap{--ks-fg:#fff;--ks-muted:rgb(235 235 245 / .6);--ks-surface:rgb(255 255 255 / .07);" +
    "--ks-border:rgb(255 255 255 / .12);--ks-income:#30d158;--ks-expense:#ff453a}" +
    ".kibo-snap[hidden],[data-home-skeleton][hidden]{display:none}" +
    ".kibo-snap .ks-pill{align-self:flex-start;display:inline-flex;align-items:center;gap:.4rem;" +
    "padding:.3rem .75rem;border:1px solid var(--ks-border);border-radius:9999px;background:var(--ks-surface);" +
    "font-size:.75rem;color:var(--ks-muted)}" +
    ".kibo-snap .ks-dot{width:.45rem;height:.45rem;border-radius:9999px;background:currentColor;" +
    "animation:ks-pulse 1.2s ease-in-out infinite}" +
    "@keyframes ks-pulse{50%{opacity:.3}}" +
    "@media (prefers-reduced-motion:reduce){.kibo-snap .ks-dot{animation:none}}" +
    ".kibo-snap .ks-card{padding:1.25rem;border:1px solid var(--ks-border);border-radius:1.75rem;background:var(--ks-surface)}" +
    ".kibo-snap h2{margin:0 0 .75rem;font-size:1.05rem}" +
    ".kibo-snap p{margin:0}" +
    ".kibo-snap .ks-label{font-size:.8rem;color:var(--ks-muted)}" +
    ".kibo-snap .ks-balance{margin:.25rem 0 1rem;font-size:2rem;font-weight:700;letter-spacing:-.02em}" +
    ".kibo-snap .ks-totals{display:flex;gap:1.5rem}" +
    ".kibo-snap .ks-totals strong{display:block;font-size:1rem}" +
    ".kibo-snap .ks-income{color:var(--ks-income)}" +
    ".kibo-snap .ks-expense{color:var(--ks-expense)}" +
    ".kibo-snap .ks-grid{display:grid;grid-template-columns:1fr;gap:1rem}" +
    "@media (min-width:1024px){.kibo-snap .ks-grid{grid-template-columns:1fr 1fr}}" +
    ".kibo-snap ul{margin:0;padding:0;list-style:none}" +
    ".kibo-snap li{display:flex;align-items:center;gap:.75rem;padding:.5rem 0}" +
    ".kibo-snap .ks-icon{flex-shrink:0;width:2.25rem;text-align:center;font-size:1.25rem}" +
    ".kibo-snap .ks-text{flex:1;min-width:0}" +
    ".kibo-snap .ks-text span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".kibo-snap .ks-sub{font-size:.75rem;color:var(--ks-muted)}" +
    ".kibo-snap .ks-amount{flex-shrink:0;font-weight:600}";

  function node(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    // Solo textContent: los textos vienen de lo que escribió el usuario.
    if (text != null) el.textContent = text;
    return el;
  }

  function row(icon, title, subtitle, amount, amountClass) {
    var li = node("li");
    var iconEl = node("span", "ks-icon", icon);
    iconEl.setAttribute("aria-hidden", "true");
    var text = node("div", "ks-text");
    text.appendChild(node("span", "", title));
    text.appendChild(node("span", "ks-sub", subtitle));
    li.appendChild(iconEl);
    li.appendChild(text);
    li.appendChild(node("span", "ks-amount" + (amountClass ? " " + amountClass : ""), amount));
    return li;
  }

  function balanceVisible() {
    try {
      return localStorage.getItem("kibo-balance-visible") !== "false";
    } catch (e) {
      return true;
    }
  }

  function laPazMonth(date) {
    var shifted = new Date(date.getTime() + LA_PAZ_OFFSET_MS);
    return shifted.getUTCFullYear() * 12 + shifted.getUTCMonth();
  }

  /** Una copia de otro mes mostraría el saldo de un período que ya cerró. */
  function isUsable(snapshot) {
    if (!snapshot || snapshot.version !== SNAPSHOT_VERSION) return false;
    var saved = new Date(snapshot.savedAt);
    if (isNaN(saved.getTime())) return false;
    return laPazMonth(saved) === laPazMonth(new Date());
  }

  function build(snapshot) {
    var visible = balanceVisible();
    var root = node("div", "kibo-snap");
    root.setAttribute("aria-busy", "true");

    var pill = node("p", "ks-pill");
    pill.appendChild(node("span", "ks-dot"));
    pill.appendChild(document.createTextNode("Actualizando…"));
    root.appendChild(pill);

    var hero = node("section", "ks-card");
    hero.appendChild(node("p", "ks-label", snapshot.periodLabel));
    hero.appendChild(
      node(
        "p",
        "ks-balance" + (visible && snapshot.balanceNegative ? " ks-expense" : ""),
        visible ? snapshot.balance : MASK,
      ),
    );
    var totals = node("div", "ks-totals");
    var income = node("div");
    income.appendChild(node("span", "ks-label", "Ingresos"));
    income.appendChild(node("strong", "ks-income", visible ? snapshot.income : MASK));
    var expense = node("div");
    expense.appendChild(node("span", "ks-label", "Gastos"));
    expense.appendChild(node("strong", "ks-expense", visible ? snapshot.expense : MASK));
    totals.appendChild(income);
    totals.appendChild(expense);
    hero.appendChild(totals);
    root.appendChild(hero);

    var grid = node("div", "ks-grid");
    var categories = snapshot.categories || [];
    if (categories.length > 0) {
      var categoriesCard = node("section", "ks-card");
      categoriesCard.appendChild(node("h2", "", "Gastos por categoría"));
      var categoryList = node("ul");
      categories.forEach(function (category) {
        categoryList.appendChild(
          row(category.icon, category.name, category.percentage + "% del gasto", category.amount, ""),
        );
      });
      categoriesCard.appendChild(categoryList);
      grid.appendChild(categoriesCard);
    }

    var recentCard = node("section", "ks-card");
    recentCard.appendChild(node("h2", "", "Últimos movimientos"));
    var recent = snapshot.recent || [];
    if (recent.length === 0) {
      recentCard.appendChild(node("p", "ks-sub", "No hay movimientos en este período."));
    } else {
      var recentList = node("ul");
      recent.forEach(function (item) {
        recentList.appendChild(
          row(item.icon, item.title, item.subtitle, item.amount, item.income ? "ks-income" : ""),
        );
      });
      recentCard.appendChild(recentList);
    }
    grid.appendChild(recentCard);
    root.appendChild(grid);

    return root;
  }

  function show(snapshot) {
    var container = document.querySelector("[data-home-snapshot]");
    // El inicio real ya llegó y reemplazó el fallback: no hay nada que tapar.
    if (!container || !container.isConnected) return;
    if (!document.getElementById("kibo-snap-style")) {
      var style = node("style", "", CSS);
      style.id = "kibo-snap-style";
      document.head.appendChild(style);
    }
    container.replaceChildren(build(snapshot));
    container.hidden = false;
    var skeleton = document.querySelector("[data-home-skeleton]");
    if (skeleton) skeleton.hidden = true;
  }

  function readSnapshot(done) {
    var request;
    try {
      // Sin versión: abre la que haya, sin pelear con la app por la actualización.
      request = indexedDB.open(DB_NAME);
    } catch (e) {
      return;
    }
    request.onupgradeneeded = function () {
      // La base no existía: no se crea desde acá (la crea la app con sus tablas).
      request.transaction.abort();
    };
    request.onsuccess = function () {
      var db = request.result;
      db.onversionchange = function () {
        db.close();
      };
      try {
        if (!db.objectStoreNames.contains(STORE)) {
          db.close();
          return;
        }
        var tx = db.transaction(STORE, "readonly");
        var read = tx.objectStore(STORE).get(KEY);
        read.onsuccess = function () {
          if (isUsable(read.result)) done(read.result);
        };
        tx.oncomplete = function () {
          db.close();
        };
        tx.onerror = function () {
          db.close();
        };
      } catch (e) {
        db.close();
      }
    };
  }

  function whenContainerExists(callback) {
    if (document.querySelector("[data-home-snapshot]")) {
      callback();
      return;
    }
    // El script puede correr antes de que llegue el HTML del fallback.
    var observer = new MutationObserver(function () {
      if (document.querySelector("[data-home-snapshot]")) {
        observer.disconnect();
        callback();
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(function () {
      observer.disconnect();
    }, WAIT_FOR_CONTAINER_MS);
  }

  readSnapshot(function (snapshot) {
    whenContainerExists(function () {
      show(snapshot);
    });
  });
})();
