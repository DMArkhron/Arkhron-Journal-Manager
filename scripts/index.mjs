import { readableFragment } from "./reader.mjs";
export const OBSERVER = "OBSERVER";
export const keyOf = (entryId, pageId) => `${entryId}:${pageId ?? ""}`;
export const PAGE_TYPES = ["text", "image", "video", "pdf", "other"];
export const sharedSource = entry => entry?.flags?.["arkhron-journal-manager"]?.sharedSource;
export const LAYOUT_TYPES = ["npc", "place", "treasure", "handout"];
export const normalize = value => String(value ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

export function canRead(document, user) {
  return Boolean(document && user && (user.isGM || document.testUserPermission?.(user, OBSERVER)));
}

export function resolveTarget(entries, target, user) {
  const entry = entries.get(target?.entryId);
  if (!entry || sharedSource(entry) || (!target.pageId && !canRead(entry, user))) return null;
  const page = target.pageId ? entry.pages.get(target.pageId) : null;
  if (target.pageId && !canRead(page, user)) return null;
  return { entry, page };
}

export function plainText(html, isGM, dom = document) {
  const template = readableFragment(html, isGM, dom);
  const fragment = template.content;
  fragment.querySelectorAll("iframe").forEach(element => element.remove());
  fragment.querySelectorAll("p,br,li,h1,h2,h3,h4,h5,h6,div,td").forEach(element => element.append(" "));
  return fragment.textContent.replace(/@[\w]+\[[^\]]+\](?:\{[^}]*\})?/g, " ").replace(/\s+/g, " ").trim();
}

export function buildIndex(entries, user, toText = plainText) {
  const rows = [];
  for (const entry of entries) {
    if (sharedSource(entry)) continue;
    const entryReadable = canRead(entry, user);
    const folder = entry.folder?.name ?? "";
    const folderId = entry.folder?.id ?? "";
    if (entryReadable) rows.push({ entryId: entry.id, pageId: "", key: keyOf(entry.id), entry: entry.name, page: "", folder, folderId, text: "" });
    for (const page of [...entry.pages].sort((a,b) => (a.sort ?? 0) - (b.sort ?? 0))) {
      if (!canRead(page, user)) continue;
      const text = page.type === "text" && typeof page.text?.content === "string" ? toText(page.text.content, user.isGM) : "";
      rows.push({
        entryId: entry.id, pageId: page.id, key: keyOf(entry.id, page.id),
        entry: entryReadable ? entry.name : "", sourceTitle:entry.name, page: page.name, folder:entryReadable ? folder : "", folderId:entryReadable ? folderId : "", text,
        standalone:!entryReadable,
        type: PAGE_TYPES.includes(page.type) ? page.type : "other",
        layout: page.getFlag?.("arkhron-journal-manager","layout")
      });
    }
  }
  return rows.map(row => ({
    ...row, nameIndex: normalize(`${row.entry} ${row.page}`),
    bodyIndex: normalize(row.text), folderIndex: normalize(row.folder)
  }));
}

export function filterRows(rows, { type = "", folder = "*" } = {}, savedKeys = null) {
  const inFolder = folder === "*" ? rows : rows.filter(row => row.folderId === folder);
  const matching = type ? inFolder.filter(row => row.pageId && (row.type === type || row.layout === type)) : inFolder;
  if (!savedKeys) return matching;
  const saved = new Set(savedKeys);
  return matching.filter(row => saved.has(row.key) || (type && saved.has(keyOf(row.entryId))));
}

export function search(rows, input, limit = 80) {
  const query = normalize(input).trim();
  if (!query) return [];
  const words = [...new Set(query.split(/\s+/))];
  return rows.map(row => {
    const scope = row.nameIndex + " " + row.folderIndex + " " + row.bodyIndex;
    if (!words.every(word => scope.includes(word))) return null;
    const hit = words.map(word => row.bodyIndex.indexOf(word)).filter(i => i >= 0);
    // Locate the snippet using the original string so accents and surrogate pairs stay legible.
    const start = hit.length ? Math.max(0, Math.min(...hit) - 35) : 0;
    const excerpt = row.text.slice(start, start + 126).trim();
    const snippet = excerpt ? `${start ? "…" : ""}${excerpt}${start + 126 < row.text.length ? "…" : ""}` : "";
    const score = words.reduce((points, word) => points + (normalize(row.page).includes(word) ? 7 :
      row.nameIndex.includes(word) ? 4 : row.folderIndex.includes(word) ? 2 : 1), 0) + (row.pageId ? 1 : 0);
    return { ...row, snippet, score };
  }).filter(Boolean).sort((a, b) => b.score - a.score || a.entry.localeCompare(b.entry) ||
    a.page.localeCompare(b.page)).slice(0, limit);
}

export function normalizeWorkspace(value = {}) {
  const ids = rows => Array.isArray(rows) ? [...new Set(rows.filter(row => typeof row === "string"))].slice(0, 40) : [];
  const tabs = ids(value?.tabs).slice(0, 12);
  return { tabs, active: tabs.includes(value?.active) ? value.active : (tabs.at(-1) ?? ""),
    favorites: ids(value?.favorites), recent: ids(value?.recent).slice(0, 18) };
}

export function groupLibrary(rows, { unfiled, shared, activeEntry }) {
  const folders = new Map();
  for (const row of rows) {
    // Individually shared pages identify their source journal without exposing its folder.
    const key = row.standalone ? "shared" : "folder:" + row.folderId;
    if (!folders.has(key)) folders.set(key, {
      title:row.standalone ? shared : row.folder || unfiled,
      shared:Boolean(row.standalone), open:row.standalone || !row.folderId, journals:new Map()
    });
    const group = folders.get(key);
    if (row.entryId === activeEntry) group.open = true;
    if (!group.journals.has(row.entryId)) group.journals.set(row.entryId, {
      title:row.sourceTitle || row.entry, open:row.standalone || row.entryId === activeEntry, pages:[]
    });
    const record = group.journals.get(row.entryId);
    if (row.pageId) record.pages.push(row);
    else record.entry = row;
  }
  return [...folders.values()].map(group => ({
    ...group, journals:[...group.journals.values()].sort((a,b) => a.title.localeCompare(b.title))
  })).sort((a,b) => Number(b.shared) - Number(a.shared) || a.title.localeCompare(b.title));
}
