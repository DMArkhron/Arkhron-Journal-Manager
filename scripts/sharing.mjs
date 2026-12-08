import { canRead, normalize, resolveTarget, sharedSource } from "./index.mjs";

export async function applyOwnership(document, desired) {
  const current = document.ownership ?? {};
  if (Object.keys(current).length === Object.keys(desired).length &&
    Object.entries(desired).every(([key, level]) => current[key] === level)) return;
  // Foundry validates ownership as one map. Replace it so removed grants stay removed.
  await document.update({ ownership:desired }, { diff:false, recursive:false });
}

export async function retireSharedCopies(journals) {
  const copies = [...journals].filter(sharedSource);
  return Promise.allSettled(copies.map(entry => applyOwnership(entry, { default:0 })));
}

export function individualPages(journals, user) {
  const pages = [];
  for (const entry of journals) {
    if (sharedSource(entry) || canRead(entry, user)) continue;
    for (const page of entry.pages) {
      if (canRead(page, user)) pages.push({ entry, page });
    }
  }
  return pages.sort((a, b) => a.page.name.localeCompare(b.page.name));
}

export function renderPageShortcuts(root, { journals, user, image, open }) {
  const list = root.matches(".directory-list") ? root : root.querySelector(".directory-list");
  if (!list) return;
  list.querySelectorAll(".ajm-shared-pages").forEach(group => group.remove());
  list.querySelectorAll(".ajm-source-folder").forEach(group => group.remove());
  for (const row of list.querySelectorAll("[data-entry-id]")) {
    if (sharedSource(journals.get(row.dataset.entryId))) row.classList.add("ajm-retired-copy");
  }

  const search = root.querySelector("input[type=search], input[name=search]");
  const previous = search && searchHandlers.get(search);
  if (previous) {
    search.removeEventListener("input", previous);
    searchHandlers.delete(search);
  }

  const pages = individualPages(journals, user);
  if (!pages.length) return;

  const doc = list.ownerDocument;
  const folders = new Map();
  function folderList(folder) {
    if (!folder) return list;
    if (folders.has(folder.id)) return folders.get(folder.id);
    const native = [...list.querySelectorAll("[data-folder-id]")]
      .find(row => row.dataset.folderId === folder.id)?.querySelector(":scope > .subdirectory");
    if (native) { folders.set(folder.id, native); return native; }
    const row = doc.createElement("li");
    row.className = "ajm-source-folder";
    const details = doc.createElement("details");
    details.open = true;
    const label = doc.createElement("summary");
    label.textContent = folder.name;
    const contents = doc.createElement("ol");
    details.append(label, contents);
    row.append(details);
    folders.set(folder.id, contents);
    folderList(folder.folder).append(row);
    return contents;
  }
  const records = new Map();
  for (const { entry, page } of pages) {
    if (!records.has(entry.id)) {
      const section = doc.createElement(["UL", "OL"].includes(list.tagName) ? "li" : "section");
      section.className = "ajm-shared-pages";
      const details = doc.createElement("details");
      details.open = true;
      const heading = doc.createElement("summary");
      heading.textContent = entry.name;
      details.append(heading);
      const shortcuts = doc.createElement("ul");
      details.append(shortcuts);
      section.append(details);
      folderList(entry.folder).append(section);
      records.set(entry.id, { section, shortcuts, name:entry.name });
    }
    const { shortcuts } = records.get(entry.id);
    const row = doc.createElement("li");
    const button = doc.createElement("button");
    button.type = "button";
    const src = image(page);
    if (src) {
      const thumb = doc.createElement("img");
      thumb.src = src;
      thumb.alt = "";
      thumb.loading = "lazy";
      button.append(thumb);
    }
    button.append(doc.createTextNode(page.name));
    button.addEventListener("click", () => {
      const target = resolveTarget(journals, { entryId:entry.id, pageId:page.id }, user);
      if (target) open(target.entry, target.page.id);
    });
    row.append(button);
    shortcuts.append(row);
  }


  if (!search) return;
  const applyFilter = () => {
    const query = normalize(search.value).trim();
    for (const { section, shortcuts, name } of records.values()) {
      for (const row of shortcuts.children) row.hidden = !normalize(name + " " + row.textContent).includes(query);
      section.hidden = [...shortcuts.children].every(row => row.hidden);
    }
    for (const folder of list.querySelectorAll(".ajm-source-folder")) {
      folder.hidden = !folder.querySelector(".ajm-shared-pages:not([hidden])");
    }
  };
  // The directory may re-render its list while retaining the search field.
  searchHandlers.set(search, applyFilter);
  search.addEventListener("input", applyFilter);
  applyFilter();
}

const searchHandlers = new WeakMap();
