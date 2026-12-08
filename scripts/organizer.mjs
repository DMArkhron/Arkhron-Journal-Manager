export function pageOrderUpdates(pages, sourceId, targetId, before) {
  const order = [...pages].sort((a, b) => a.sort - b.sort);
  const source = order.find(page => page.id === sourceId);
  const target = order.find(page => page.id === targetId);
  if (!source || !target || source === target) return [];
  const next = order.filter(page => page !== source);
  next.splice(next.indexOf(target) + (before ? 0 : 1), 0, source);
  if (next.every((page, index) => page === order[index])) return [];
  return next.flatMap((page, index) => {
    const sort = (index + 1) * 100000;
    return page.sort === sort ? [] : [{ _id:page.id, sort }];
  });
}

export function folderPath(folder) {
  const names = [];
  const seen = new Set();
  for (let current = folder; current && !seen.has(current.id); current = current.folder) {
    seen.add(current.id);
    names.unshift(current.name);
  }
  return names.join(" / ");
}

export function bindJournalMenu(root, getActions) {
  const doc = root.ownerDocument;
  const menu = doc.createElement("div");
  menu.className = "ajm-context-menu";
  menu.setAttribute("popover", "manual");
  menu.setAttribute("role", "menu");
  root.append(menu);
  let openedFrom = null;

  function open(trigger, point) {
    const actions = getActions(trigger.dataset.key);
    if (!actions.length) return false;
    openedFrom = trigger;
    menu.replaceChildren(...actions.map(({ label, icon, callback }) => {
      const button = doc.createElement("button");
      button.type = "button";
      button.setAttribute("role", "menuitem");
      const glyph = doc.createElement("i");
      glyph.className = "fa-solid " + icon;
      glyph.setAttribute("aria-hidden", "true");
      button.append(glyph, doc.createTextNode(label));
      button.addEventListener("click", () => {
        menu.hidePopover();
        callback();
      });
      return button;
    }));
    if (!menu.matches(":popover-open")) menu.showPopover();
    menu.style.left = Math.max(6, Math.min(point.x, doc.documentElement.clientWidth - menu.offsetWidth - 6)) + "px";
    menu.style.top = Math.max(6, Math.min(point.y, doc.documentElement.clientHeight - menu.offsetHeight - 6)) + "px";
    menu.firstElementChild.focus({ preventScroll:true });
    return true;
  }

  root.addEventListener("contextmenu", event => {
    const trigger = event.target.closest("[data-ajm-context][data-key]");
    if (!trigger || !root.contains(trigger)) return;
    const box = trigger.getBoundingClientRect();
    const point = event.clientX || event.clientY ? { x:event.clientX, y:event.clientY } : { x:box.left, y:box.bottom };
    if (!open(trigger, point)) return;
    event.preventDefault();
    event.stopPropagation();
  }, { capture:true });

  root.addEventListener("click", event => {
    const trigger = event.target.closest("[data-ajm-menu][data-key]");
    if (!trigger) return;
    const box = trigger.getBoundingClientRect();
    open(trigger, { x:box.left, y:box.bottom });
  });

  menu.addEventListener("focusout", event => {
    if (!menu.contains(event.relatedTarget)) menu.hidePopover();
  });
  menu.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault();
      menu.hidePopover();
      openedFrom?.focus({ preventScroll:true });
      return;
    }
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const choices = [...menu.children];
    const index = choices.indexOf(doc.activeElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? choices.length - 1 :
      (index + (event.key === "ArrowUp" ? -1 : 1) + choices.length) % choices.length;
    choices[next].focus();
  });
}

export function bindPageDrag(root, { reorder, transfer }) {
  const pageSelector = ".ajm-page-list [data-action-key=page]";
  const entrySelector = "[data-ajm-entry-drop]";
  let source = null;
  let marker = null;

  function resetMarker() {
    if (marker) delete marker.dataset.dropEdge;
    marker = null;
  }

  function destination(event) {
    if (!source) return null;
    const entry = event.target.closest(entrySelector);
    if (entry && entry.dataset.key !== source.split(":")[0] + ":") return { button:entry, edge:"into" };
    const list = event.target.closest(".ajm-page-list ol");
    if (!list) return null;
    const rows = [...list.querySelectorAll(pageSelector)].filter(row => row.dataset.key !== source);
    const next = rows.find(row => {
      const rect = row.getBoundingClientRect();
      return event.clientY < rect.top + rect.height / 2;
    });
    const button = next ?? rows.at(-1);
    return button ? { button, edge:next ? "before" : "after" } : null;
  }

  function reset() {
    source = null;
    resetMarker();
  }

  root.addEventListener("dragstart", event => {
    const row = event.target.closest(pageSelector);
    if (!row?.draggable || !event.dataTransfer) return;
    source = row.dataset.key;
    event.dataTransfer.setData("text/plain", source);
    event.dataTransfer.effectAllowed = "move";
  });
  root.addEventListener("dragover", event => {
    resetMarker();
    const result = destination(event);
    if (!result) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    marker = result.button;
    marker.dataset.dropEdge = result.edge;
  });
  root.addEventListener("dragleave", event => {
    if (!root.contains(event.relatedTarget)) resetMarker();
  });
  root.addEventListener("drop", event => {
    const result = destination(event);
    const from = source;
    reset();
    if (!result) return;
    event.preventDefault();
    const to = result.button.dataset.key;
    if (result.edge === "into") transfer(from, to);
    else reorder(from, to, result.edge === "before");
  });
  root.addEventListener("dragend", reset);
}
