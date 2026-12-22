"use strict";

import { emptyScene } from "./scenes.js";
import { el } from "./dom.js";
import { valuesData, getActiveValues, setActiveValues, MAX_VALUES, computeNextCustomId, isCustomValue } from "./values.js";
import { SoundFX } from "./audio.js";
import { escapeHTML, toast, LS, safeJSONParse, showPromptModal, showConfirmModal, prefersReducedMotion, normalizeText } from "./utils.js";
import { renderActionValueOptions, syncActionValueRename } from "./ui_path.js";
import { renderExposureValueOptions, syncCustomValueRename } from "./exposure.js";
import { getDomainOf } from "./illustrations.js";
import { renderIcon } from "./icons.js";

export function initValuesModule() {
  initCustomValueForm();
  initDeckFilters();
  renderCards();
  renderActiveList();
  initTouchReorder();
}

function initDeckFilters() {
  const searchInput = document.getElementById("deckSearch");
  const domainFilter = document.getElementById("deckFilterDomain");
  const onlySelectedFilter = document.getElementById("deckOnlySelected");

  searchInput?.addEventListener("input", renderCards);
  domainFilter?.addEventListener("change", renderCards);
  onlySelectedFilter?.addEventListener("change", renderCards);
}

function initCustomValueForm() {
  const addBtn = document.getElementById("addCustomBtn");
  const nameInput = document.getElementById("customName");
  const defInput = document.getElementById("customDef");
  if (!addBtn || !nameInput || !defInput) return;

  addBtn.addEventListener("click", () => {
    const name = (nameInput.value || "").trim();
    const def = (defInput.value || "").trim();

    if (!name || !def) {
      toast("Completa nombre y definición");
      return;
    }

    const alreadyExists = valuesData.some(v => normalizeText(v.name) === normalizeText(name));
    if (alreadyExists) {
      toast("Ese valor ya existe en el mazo");
      return;
    }

    const domain = document.getElementById("customDomain")?.value || "growth";
    const newValue = { id: computeNextCustomId(), name, def, domain };
    valuesData.push(newValue);
    valuesData.sort((a, b) => a.name.localeCompare(b.name));

    const customValues = safeJSONParse(localStorage.getItem(LS.customValues), []);
    customValues.push(newValue);
    localStorage.setItem(LS.customValues, JSON.stringify(customValues));

    const added = toggleValue(newValue.id);
    // El valor nuevo no existía en el mazo renderizado: hay que volver a pintarlo.
    renderCards();
    // toggleValue restaura el scroll en el siguiente frame: revelar después de eso.
    requestAnimationFrame(() => requestAnimationFrame(() => revealCard(newValue.id)));
    nameInput.value = "";
    defInput.value = "";
    toast(added ? `«${name}» ya está en tu Top 10` : `«${name}» está en el mazo. Tu Top 10 ya tiene ${MAX_VALUES}.`);
  });
}

export function renderCards() {
  if (!el.cards) return;
  el.cards.innerHTML = "";
  const activeIds = getActiveValues().map(v => v.id);

  const searchInput = document.getElementById("deckSearch");
  const domainFilter = document.getElementById("deckFilterDomain");
  const onlySelectedFilter = document.getElementById("deckOnlySelected");

  const query = normalizeText(searchInput?.value).trim();
  const domain = domainFilter?.value || "all";
  const onlySelected = onlySelectedFilter?.checked || false;

  const filteredValues = valuesData.filter(v => {
    const matchesQuery = normalizeText(v.name).includes(query) || normalizeText(v.def).includes(query);
    if (!matchesQuery) return false;

    if (domain !== "all" && getDomainOf(v) !== domain) return false;

    if (onlySelected && !activeIds.includes(v.id)) return false;

    return true;
  });

  const isFiltered = !!query || domain !== "all" || onlySelected;
  const status = document.getElementById("deckStatus");
  if (status) status.textContent = isFiltered ? `${filteredValues.length} valores encontrados` : "";

  if (filteredValues.length === 0) {
    el.cards.innerHTML = `
      <div class="deck-empty">
        <p>No hay valores con ese filtro.</p>
        <button class="btn btn-sm secondary" type="button">Ver todo el mazo</button>
      </div>`;
    el.cards.querySelector("button").addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      if (domainFilter) domainFilter.value = "all";
      if (onlySelectedFilter) onlySelectedFilter.checked = false;
      renderCards();
      searchInput?.focus();
    });
    return;
  }

  const reduced = prefersReducedMotion();
  // fromTo con destino explícito: gsap.from tomaba la opacidad a medio fundido como
  // destino si el bloque se abría y cerraba rápido, y las cartas quedaban translúcidas.
  const animate = (card, i) => {
    gsap.killTweensOf(card);
    gsap.fromTo(card,
      { opacity: 0, y: reduced ? 0 : 8 },
      { opacity: 1, y: 0, duration: reduced ? 0 : 0.2, delay: reduced ? 0 : Math.min(i * 0.015, 0.25), clearProps: "opacity,transform" });
  };

  // Sin búsqueda ni filtros: divulgación progresiva por dominio (4 bloques plegables).
  // Con búsqueda o filtros: lista plana, para ver todos los resultados juntos.
  const grouped = !isFiltered;
  if (!grouped) {
    filteredValues.forEach((v, i) => {
      const card = buildCard(v, activeIds);
      el.cards.appendChild(card);
      animate(card, i);
    });
    return;
  }

  const openGroups = getOpenGroups();
  DECK_GROUPS.forEach(({ key, label }) => {
    const items = filteredValues.filter(v => getDomainOf(v) === key);
    if (items.length === 0) return;
    const details = document.createElement("details");
    details.className = "deck-group";
    details.dataset.domain = key;
    details.open = openGroups.includes(key);
    details.innerHTML = `
      <summary class="deck-group-summary">
        <span class="deck-group-title">${label}</span>
        <span class="deck-group-meta" data-role="meta"></span>
      </summary>
      <div class="values-grid deck-group-grid"></div>
    `;
    const grid = details.querySelector(".deck-group-grid");
    items.forEach(v => grid.appendChild(buildCard(v, activeIds)));
    details.addEventListener("toggle", () => {
      saveOpenGroup(key, details.open);
      if (details.open) grid.querySelectorAll(".card-container").forEach((c, i) => animate(c, i));
    });
    el.cards.appendChild(details);
  });
  updateGroupCounts();
}

const DECK_GROUPS = [
  { key: "work", label: "Trabajo / Educación" },
  { key: "rel", label: "Relaciones" },
  { key: "growth", label: "Crecimiento / Salud" },
  { key: "leisure", label: "Ocio / Tiempo libre" }
];
const DECK_OPEN_KEY = "vv_deck_open_groups_v1";

function getOpenGroups() {
  try {
    const saved = JSON.parse(localStorage.getItem(DECK_OPEN_KEY));
    if (Array.isArray(saved)) return saved;
  } catch { /* preferencia no disponible */ }
  return ["work"]; // Primer uso: abre el primer bloque para que el mazo no se vea vacío.
}

function saveOpenGroup(key, isOpen) {
  const open = new Set(getOpenGroups());
  if (isOpen) open.add(key); else open.delete(key);
  try { localStorage.setItem(DECK_OPEN_KEY, JSON.stringify([...open])); } catch { /* sin almacenamiento */ }
}

function updateGroupCounts() {
  el.cards?.querySelectorAll(".deck-group").forEach(g => {
    const total = g.querySelectorAll(".card-container").length;
    const chosen = g.querySelectorAll(".card.selected").length;
    const meta = g.querySelector('[data-role="meta"]');
    if (meta) meta.textContent = chosen ? `${total} valores · ${chosen} en tu Top 10` : `${total} valores`;
  });
}

/** Abre el bloque que contiene un valor y lo lleva a la vista (p. ej. tras crear uno propio). */
function revealCard(id) {
  const btn = el.cards?.querySelector(`.select-btn[data-id="${id}"]`);
  const group = btn?.closest(".deck-group");
  if (group && !group.open) group.open = true;
  btn?.closest(".card-container")?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function buildCard(v, activeIds) {
    const isSelected = activeIds.includes(v.id);
    const isCustom = isCustomValue(v);

    const card = document.createElement("div");
    card.className = "card-container";
    card.setAttribute("role", "article");
    card.setAttribute("aria-label", `Valor ${v.name}`);
    card.dataset.domain = getDomainOf(v);
    card.innerHTML = `
      <div class="card ${isSelected ? "selected" : ""}">
        <div class="card-content">
          <h3 class="card-title">${escapeHTML(v.name)}</h3>
          <p class="card-def">${escapeHTML(v.def)}</p>
          <div class="card-actions">
            <button class="btn btn-sm secondary select-btn${isSelected ? " is-selected" : ""}" data-id="${v.id}" aria-label="${isSelected ? "Quitar" : "Agregar"} ${escapeHTML(v.name)}">
              ${isSelected ? "Quitar" : "Agregar"}
            </button>
            ${isCustom ? `
              <button class="btn btn-sm secondary edit-btn" data-id="${v.id}" title="Editar" aria-label="Editar valor">${renderIcon("edit", { size: 14 })}</button>
              <button class="btn btn-sm danger delete-btn" data-id="${v.id}" title="Eliminar" aria-label="Eliminar valor">${renderIcon("trash", { size: 14 })}</button>
            ` : ""}
          </div>
        </div>
      </div>
    `;

    // Click en el botón de selección
    card.querySelector(".select-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleValue(v.id);
    });

    // Click en la tarjeta completa alterna selección
    card.addEventListener("click", (e) => {
      if (e.target.closest(".card-actions")) return;
      toggleValue(v.id);
    });

    if (isCustom) {
      card.querySelector(".edit-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        editCustomValue(v.id);
      });
      card.querySelector(".delete-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        deleteCustomValue(v.id);
      });
    }

    return card;
}

function updateSingleCardState(id, isSelected) {
  const selectBtn = el.cards?.querySelector(`.select-btn[data-id="${id}"]`);
  if (!selectBtn) return;
  const cardDiv = selectBtn.closest(".card");
  if (!cardDiv) return;

  if (isSelected) {
    cardDiv.classList.add("selected");
    selectBtn.className = "btn btn-sm secondary select-btn is-selected";
    selectBtn.textContent = "Quitar";
  } else {
    cardDiv.classList.remove("selected");
    selectBtn.className = "btn btn-sm secondary select-btn";
    selectBtn.textContent = "Agregar";
  }
  const name = valuesData.find(v => v.id === id)?.name || "";
  selectBtn.setAttribute("aria-label", `${isSelected ? "Quitar" : "Agregar"} ${name}`);
  updateGroupCounts();
}

export function toggleValue(id) {
  const scrollPos = window.scrollY;
  let active = getActiveValues();
  const idx = active.findIndex(v => v.id === id);
  let isSelected = false;

  if (idx > -1) {
    const [removed] = active.splice(idx, 1);
    toast(`Quitaste «${removed.name}»`, { actionLabel: "Deshacer", onAction: () => restoreValue(id, idx) });
  } else {
    if (active.length >= MAX_VALUES) {
      toast("Tu Top 10 está completo. Quita uno para sumar otro.");
      return false;
    }
    const val = valuesData.find(v => v.id === id);
    if (val) active.push(val);
    toast(`«${val?.name}» entra en tu Top 10`);
    SoundFX.approval();
    isSelected = true;
  }

  setActiveValues(active);
  refreshSelection(id, isSelected);

  requestAnimationFrame(() => {
    window.scrollTo(0, scrollPos);
  });
  return isSelected;
}

/** Devuelve un valor quitado a la posición que ocupaba. */
function restoreValue(id, position) {
  const ids = getActiveValues().map(v => v.id);
  if (ids.includes(id) || ids.length >= MAX_VALUES) return;
  ids.splice(position, 0, id);
  setActiveValues(ids);
  refreshSelection(id, true);
}

function refreshSelection(id, isSelected) {
  if (document.getElementById("deckOnlySelected")?.checked) {
    renderCards();
  } else {
    updateSingleCardState(id, isSelected);
  }
  renderActiveList();
  renderActionValueOptions();
  renderExposureValueOptions();
}

async function editCustomValue(id) {
  const val = valuesData.find(v => v.id === id);
  if (!val) return;

  const newName = await showPromptModal("Editar nombre del valor:", val.name);
  if (newName === null) return;
  const trimmedName = newName.trim();
  if (!trimmedName) {
    toast("El nombre no puede estar vacío");
    return;
  }

  const newDef = await showPromptModal("Editar definición:", val.def);
  if (newDef === null) return;
  const trimmedDef = newDef.trim();
  if (!trimmedDef) {
    toast("La definición no puede estar vacía");
    return;
  }

  const alreadyExists = valuesData.some(v => v.id !== id && v.name.toLowerCase() === trimmedName.toLowerCase());
  if (alreadyExists) {
    toast("Ese nombre de valor ya existe");
    return;
  }

  const scrollPos = window.scrollY;
  const oldName = val.name;
  val.name = trimmedName;
  val.def = trimmedDef;

  const customValues = safeJSONParse(localStorage.getItem(LS.customValues), []);
  const customVal = customValues.find(v => v.id === id);
  if (customVal) {
    customVal.name = trimmedName;
    customVal.def = trimmedDef;
    localStorage.setItem(LS.customValues, JSON.stringify(customValues));
  }

  // Sincronizar con los compromisos existentes en localStorage (B7)
  if (trimmedName !== oldName) {
    // En memoria, no solo en localStorage: si no, el siguiente guardado revertía el nombre.
    syncActionValueRename(oldName, trimmedName);

    // Sincronizar con la jerarquía de exposición y sus registros (B11, C3)
    try {
      syncCustomValueRename(oldName, trimmedName);
    } catch (err) {
      console.error("No se pudo sincronizar el renombre en exposición:", err);
    }
  }

  renderCards();
  renderActiveList();
  renderActionValueOptions();
  renderExposureValueOptions();
  toast("Valor editado");

  requestAnimationFrame(() => {
    window.scrollTo(0, scrollPos);
  });
}

async function deleteCustomValue(id) {
  const confirmResult = await showConfirmModal("¿Eliminar valor?", "¿Seguro que deseas eliminar permanentemente este valor del mazo?");
  if (!confirmResult) return;

  const scrollPos = window.scrollY;
  const idx = valuesData.findIndex(v => v.id === id);
  if (idx > -1) valuesData.splice(idx, 1);

  let customValues = safeJSONParse(localStorage.getItem(LS.customValues), []);
  customValues = customValues.filter(v => v.id !== id);
  localStorage.setItem(LS.customValues, JSON.stringify(customValues));

  let active = getActiveValues().map(v => v.id);
  if (active.includes(id)) {
    active = active.filter(activeId => activeId !== id);
    setActiveValues(active);
  }

  renderCards();
  renderActiveList();
  renderActionValueOptions();
  renderExposureValueOptions();
  toast("Valor eliminado");

  requestAnimationFrame(() => {
    window.scrollTo(0, scrollPos);
  });
}

let lastRenderedIds = new Set();

export function renderActiveList() {
  if (!el.list) return;
  // FLIP: recordar dónde estaba cada fila para que se deslice a su nuevo lugar.
  const oldTops = new Map([...el.list.querySelectorAll(".rank-item")].map(li => [li.dataset.id, li.getBoundingClientRect().top]));
  el.list.innerHTML = "";
  const active = getActiveValues();
  const currentIds = new Set(active.map(v => v.id));

  const count = active.length;
  el.counter.textContent = count === 0
      ? "Selecciona hasta 10 valores"
      : `${count}/10 seleccionados`;

  if (count === 0) {
    const li = document.createElement("li");
    li.className = "empty-state-item";
    li.innerHTML = `
      ${emptyScene("values")}
      <p>Aún no eliges ninguno. Toca una carta del mazo de abajo y aparecerá aquí.</p>
    `;
    el.list.appendChild(li);
    lastRenderedIds = currentIds;
    return;
  }

  active.forEach((v, i) => {
    const isNew = !lastRenderedIds.has(v.id);
    const li = document.createElement("li");
    li.className = isNew ? "rank-item entering" : "rank-item";
    li.draggable = true;
    li.dataset.index = i;
    li.dataset.id = v.id;
    li.title = v.def;
    li.innerHTML = `
      <span class="rank-num">${i + 1}</span>
      <div class="grab" title="Arrastrar para reordenar" aria-hidden="true">≡</div>
      <div class="rank-name">${escapeHTML(v.name)}</div>
      <div class="rank-arrows">
        ${i > 0 ? `<button class="arrow-btn" data-from="${i}" data-to="${i - 1}" title="Subir prioridad" aria-label="Subir prioridad de ${escapeHTML(v.name)}">${renderIcon("arrowUp", { size: 14 })}</button>` : "<span class=\"arrow-placeholder\"></span>"}
        ${i < active.length - 1 ? `<button class="arrow-btn" data-from="${i}" data-to="${i + 1}" title="Bajar prioridad" aria-label="Bajar prioridad de ${escapeHTML(v.name)}">${renderIcon("arrowDown", { size: 14 })}</button>` : "<span class=\"arrow-placeholder\"></span>"}
      </div>
      <button class="mini-btn remove-btn" data-id="${v.id}" title="Quitar de mi Top 10" aria-label="Quitar ${escapeHTML(v.name)} de mi Top 10">${renderIcon("cross", { size: 14 })}</button>
    `;

    // Desktop drag-and-drop
    li.addEventListener("dragstart", (e) => {
      li.classList.add("dragging");
      e.dataTransfer.setData("text/plain", i);
      e.dataTransfer.effectAllowed = "move";
    });
    li.addEventListener("dragend", () => {
      li.classList.remove("dragging");
      el.list.querySelectorAll(".rank-item").forEach(item => item.classList.remove("drop-target"));
    });
    li.addEventListener("dragover", (e) => {
      e.preventDefault();
      li.classList.add("drop-target");
    });
    li.addEventListener("dragleave", () => li.classList.remove("drop-target"));
    li.addEventListener("drop", (e) => {
      e.preventDefault();
      const from = parseInt(e.dataTransfer.getData("text/plain"));
      if (from !== i) reorderValues(from, i);
    });

    // Arrow buttons (reliable tap-based reorder for mobile)
    li.querySelectorAll(".arrow-btn").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        reorderValues(parseInt(btn.dataset.from), parseInt(btn.dataset.to));
      });
    });

    li.querySelector(".remove-btn").addEventListener("click", () => toggleValue(v.id));
    el.list.appendChild(li);
  });

  lastRenderedIds = currentIds;

  if (prefersReducedMotion()) return;
  el.list.querySelectorAll(".rank-item").forEach(li => {
    const oldTop = oldTops.get(li.dataset.id);
    if (oldTop === undefined) return;
    const delta = oldTop - li.getBoundingClientRect().top;
    if (Math.abs(delta) > 1) gsap.fromTo(li, { y: delta }, { y: 0, duration: 0.28, ease: "power2.out", clearProps: "transform" });
  });
}

function initTouchReorder() {
  const list = el.list;
  if (!list || list._touchReorderInitialized) return;
  list._touchReorderInitialized = true;

  let dragEl = null;
  let fromIdx = -1;
  let ghost = null;

  list.addEventListener("touchstart", (e) => {
    const grab = e.target.closest(".grab");
    if (!grab) return;
    const target = e.target.closest(".rank-item");
    if (!target) return;
    dragEl = target;
    fromIdx = parseInt(target.dataset.index);
    dragEl.classList.add("dragging");

    ghost = dragEl.cloneNode(true);
    ghost.style.cssText = `position:fixed;opacity:0.6;pointer-events:none;z-index:9999;width:${dragEl.offsetWidth}px;transition:none;border:2px dashed var(--primary);`;
    document.body.appendChild(ghost);
  }, { passive: true });

  list.addEventListener("touchmove", (e) => {
    if (!dragEl) return;
    e.preventDefault();
    const touch = e.touches[0];
    if (ghost) {
      ghost.style.left = `${touch.clientX - dragEl.offsetWidth / 2}px`;
      ghost.style.top = `${touch.clientY - dragEl.offsetHeight / 2}px`;
    }
    const el2 = document.elementFromPoint(touch.clientX, touch.clientY);
    const overItem = el2?.closest(".rank-item");
    list.querySelectorAll(".rank-item").forEach(i => i.classList.remove("drop-target"));
    if (overItem && overItem !== dragEl) overItem.classList.add("drop-target");
  }, { passive: false });

  list.addEventListener("touchend", (e) => {
    if (!dragEl) return;
    if (ghost) { ghost.remove(); ghost = null; }
    dragEl.classList.remove("dragging");
    const touch = e.changedTouches[0];
    const overEl = document.elementFromPoint(touch.clientX, touch.clientY);
    const overItem = overEl?.closest(".rank-item");
    if (overItem && overItem !== dragEl) {
      const toIdx = parseInt(overItem.dataset.index);
      if (!isNaN(fromIdx) && !isNaN(toIdx) && toIdx !== fromIdx) reorderValues(fromIdx, toIdx);
    } else {
      list.querySelectorAll(".rank-item").forEach(i => i.classList.remove("drop-target"));
    }
    dragEl = null;
    fromIdx = -1;
  });

  list.addEventListener("touchcancel", () => {
    if (ghost) { ghost.remove(); ghost = null; }
    if (dragEl) { dragEl.classList.remove("dragging"); dragEl = null; }
    fromIdx = -1;
    list.querySelectorAll(".rank-item").forEach(i => i.classList.remove("drop-target"));
  });
}

function reorderValues(from, to) {
  let active = getActiveValues();
  const [movedItem] = active.splice(from, 1);
  active.splice(to, 0, movedItem);
  const usedArrow = document.activeElement?.classList.contains("arrow-btn");
  setActiveValues(active);
  renderActiveList();
  renderActionValueOptions();
  renderExposureValueOptions();
  // La lista se vuelve a pintar: devolver el foco a la flecha de la fila movida.
  if (usedArrow) {
    const row = el.list.querySelector(`.rank-item[data-index="${to}"]`);
    const dir = to < from ? to - 1 : to + 1;
    (row?.querySelector(`.arrow-btn[data-to="${dir}"]`) || row?.querySelector(".arrow-btn"))?.focus();
  }
  SoundFX.click();
}

