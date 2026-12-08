import { buildIndex, canRead, sharedSource, search, normalizeWorkspace, resolveTarget, PAGE_TYPES, LAYOUT_TYPES, filterRows, keyOf } from "./index.mjs";
import { LANGUAGES, translate } from "./i18n.mjs";
import { formatText, mediaUrl, pageContent, readableFragment } from "./reader.mjs";
import { journalSheet } from "./sheet.mjs";
import { escape, handoutPage, readHandout, createJournalHandout, transferJournalPage, pageObserverUpdates, eligibleRecipients, selectedRecipients } from "./handouts.mjs";
import { audienceDialog, handoutDialog, movePageDialog, moveFolderDialog } from "./dialogs.mjs";

import { bindJournalMenu, bindPageDrag, folderPath, pageOrderUpdates } from "./organizer.mjs";

import { reconcileSharedJournal } from "./sharing.mjs";

const ID = "arkhron-journal-manager";
const HUB = "arkhron-hub";
const t = key => translate(key, game.settings.get(ID, "language"));
const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const NativeJournalSheet = foundry.applications.sheets.journal.JournalEntrySheet;
const nativeSheets = new WeakMap();
const ICONS = { text:"fa-file-lines", image:"fa-image", video:"fa-film", pdf:"fa-file-pdf", treasure:"fa-gem", npc:"fa-user", place:"fa-location-dot", handout:"fa-scroll", other:"fa-file", entry:"fa-book" };
const urlOptions = () => ({ base:document.baseURI, route:path=>foundry.utils.getRoute(path) });
const mayEdit = entry => Boolean(entry && (game.user.isGM || entry.isOwner));
const withIcon = row => ({ ...row, icon:ICONS[row.layout] ?? ICONS[row.type] ?? ICONS.entry });
const documentHooks = ["createJournalEntry", "updateJournalEntry", "deleteJournalEntry", "createJournalEntryPage",
  "updateJournalEntryPage", "deleteJournalEntryPage", "updateFolder", "deleteFolder", "updateUser"];

class JournalWorkspace extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: ID, classes: ["ajm-window"], window: { resizable: true, icon: "fa-solid fa-book-open" },
    position: { width: 1040, height: 695 }
  };
  static PARTS = { main: { template: `modules/${ID}/templates/workspace.hbs` } };
  index = null;
  query = "";
  panel = "library";
  type = "";
  folder = "*";
  focusMode = false;
  dialogPending = false;
  state = normalizeWorkspace(game.settings.get(ID, "workspace")?.[this.scope]);
  searchTimer = null;
  rebuildTimer = null;
  saves = Promise.resolve();
  searchPosition = null;
  get scope() { return `${game.world.id}:${game.user.id}`; }
  get title() { return t("title"); }

  invalidate() {
    this.index = null;
    if (!this.rendered || this.rebuildTimer) return;
    this.rebuildTimer = setTimeout(() => {
      this.rebuildTimer = null;
      if (this.rendered) this.render();
    }, 40);
  }

  row(key) { return this.index?.find(row => row.key === key); }
  valid(key) {
    if (typeof key !== "string" || !key.includes(":")) return null;
    const [entryId, pageId] = key.split(":");
    return resolveTarget(game.journal, { entryId, pageId }, game.user);
  }

  _prepareContext() {
    this.index ??= buildIndex(game.journal, game.user);
    const visible = this.index.filter(row => resolveTarget(game.journal, row, game.user));
    const indexed = new Map(visible.map(row => [row.key, row]));
    const current = indexed.get(this.state.active) ?? this.state.tabs.map(key => indexed.get(key)).find(Boolean);
    const folders = new Map(visible.map(row => [row.folderId, row.folder || t("unfiled")]));
    if (this.folder !== "*" && !folders.has(this.folder)) this.folder = "*";
    const criteria = { type: this.type, folder: this.folder };
    const saved = this.panel === "library" ? null : this.state[this.panel];
    let browse = filterRows(visible, criteria, saved);
    if (saved) {
      const priority = new Map(saved.map((key, i) => [key, i]));
      const rank = row => priority.get(row.key) ?? priority.get(keyOf(row.entryId)) ?? Infinity;
      browse.sort((a,b) => rank(a) - rank(b));
    } else {
      browse = browse.filter(row => this.type || !row.pageId || row.standalone)
        .sort((a,b) => a.folder.localeCompare(b.folder) || a.entry.localeCompare(b.entry));
    }
    const rows = this.query.trim() ? search(filterRows(visible, criteria), this.query) : browse;
    const entryPages = current ? visible.filter(row => row.entryId === current.entryId && row.pageId) : [];
    const reading = current?.pageId ? current : entryPages[0];
    const pages = entryPages.map(row => ({ ...withIcon(row), active: row.key === reading?.key, draggable:game.user.isGM }));
    const target = resolveTarget(game.journal, reading ?? current, game.user);
    const urls = urlOptions();
    const profile = readHandout(target?.page);
    const profilePage = profile && handoutPage(profile, t, urls);
    const profileEmpty = profile && !(profile.subtitle || profile.description || profile.notes ||
      (game.user.isGM && profile.secret) || mediaUrl(profile.image, urls.base, urls.route));
    return {
      query: this.query, listTitle: t(this.query.trim() ? "results" : this.panel), rows:rows.map(row => {
        const target = (row.pageId || row.shared) && resolveTarget(game.journal, row, game.user);
        const page = target?.page ?? (row.shared ? target?.entry.pages.contents[0] : null);
        return { ...withIcon(row), thumbnail:canRead(page, game.user) && this.pageImage(page, urls) };
      }),
      focusMode:this.focusMode, canCreate:Boolean(game.user.isGM), canShow:Boolean(game.user.isGM && target?.page),
      canAdd:mayEdit(target?.entry), canEdit:mayEdit(target?.page ?? target?.entry), canDeletePage:mayEdit(target?.page),
      readingKind:reading && t(reading.layout || reading.type),
      readingIcon:reading && (ICONS[reading.layout] ?? ICONS[reading.type] ?? ICONS.other),
      profileLayout:profile?.layout, profileEmpty,
      npc: profile?.layout === "npc" ? { ...profile, image:mediaUrl(profile.image, urls.base, urls.route),
        description:formatText(profile.description, { ...urls, isGM:game.user.isGM }),
        notes:formatText(profile.notes, { ...urls, isGM:game.user.isGM }),
        secret:game.user.isGM ? formatText(profile.secret, { ...urls, isGM:true }) : "" } : null,
      profilePrice:profile?.layout === "treasure" ? profile.subtitle : "",
      typeOptions: [["",t("allTypes")], ...[...PAGE_TYPES, ...LAYOUT_TYPES].map(type => [type,t(type)])]
        .map(([value,label]) => ({ value, label, selected:value===this.type })),
      folderOptions: [["*",t("allFolders")], ...[...folders].sort((a,b) => a[1].localeCompare(b[1]))]
        .map(([value,label]) => ({ value, label, selected:value===this.folder })),
      panels: ["library","favorites","recent"].map(key => ({ key, title: t(key), active: key === this.panel && !this.query.trim() })),
      tabs: this.state.tabs.map(key => indexed.get(key)).filter(Boolean).map(row => ({ ...withIcon(row), active: row.key === current?.key })),
      pages, current, entryKey:current && keyOf(current.entryId), bookmarked: current && this.state.favorites.includes(current.key),
      reading, nativeKey: reading?.key ?? current?.key,
      content: pageContent(profilePage || target?.page, {
        isGM: game.user.isGM, ...urls
      })
    };
  }

  persist() {
    const state = structuredClone(this.state);
    this.saves = this.saves.catch(() => {}).then(() => {
      const workspaces = game.settings.get(ID, "workspace") ?? {};
      return game.settings.set(ID, "workspace", { ...workspaces, [this.scope]: state });
    });
    this.saves.catch(error => console.warn(ID, error));
  }

  activate(key, replace = false) {
    if (!this.valid(key)) return this.invalidate();
    const tabs = this.state.tabs.filter(id => id !== key);
    this.state.tabs = this.state.tabs.includes(key) ? this.state.tabs :
      (replace ? [...tabs.filter(id => id !== this.state.active), key] : [...tabs, key]).slice(-12);
    this.state.active = key;
    this.state.recent = [key, ...this.state.recent.filter(id => id !== key)].slice(0, 18);
    this.persist();
    return this.render({ force: true });
  }

  async openNative(key) {
    const target = this.valid(key);
    if (!target) { ui.notifications.warn(t("unavailable")); this.invalidate(); return; }
    let sheet = nativeSheets.get(target.entry);
    if (!sheet) {
      sheet = new NativeJournalSheet({ document: target.entry });
      nativeSheets.set(target.entry, sheet);
    }
    await sheet.render({ force: true, ...(target.page ? { pageId: target.page.id } : {}) });
    if (target.page && this.valid(key)) await sheet.goToPage?.(target.page.id);
  }

  async createHandout(key, defaults = {}) {
    const entry = key ? this.valid(key)?.entry : null;
    if (key ? !mayEdit(entry) : !game.user.isGM) return;
    const folders = game.folders?.filter(folder => folder.type === "JournalEntry") ?? [];
    const data = await handoutDialog(DialogV2, t, entry, folders, ICONS, { fields:defaults, allowSecret:game.user.isGM });
    if (!data || (key ? !mayEdit(this.valid(key)?.entry) : !game.user.isGM)) return;
    const fields = Object.fromEntries(data);
    const schema = handoutPage(fields, t, urlOptions());
    if (!schema) { ui.notifications.warn(t("actionFailed")); return; }
    if (entry) {
      const [page] = await entry.createEmbeddedDocuments("JournalEntryPage", [schema]);
      if (!page) throw new Error("No journal page was created.");
      await this.openCreated(entry, page);
    } else {
      const folder = folders.find(folder => folder.id === fields.folder)?.id ?? null;
      const created = await createJournalHandout(foundry.documents.JournalEntry.implementation, schema, folder);
      if (!created?.page) throw new Error("No journal page was created.");
      await this.openCreated(created.entry, created.page);
    }
  }

  async editHandout(key) {
    const target = this.valid(key);
    if (!target || !mayEdit(target.page ?? target.entry)) return;
    if (!target.page) return this.createHandout(key, { name:target.entry.name, layout:"handout" });
    const fields = readHandout(target.page);
    if (!fields) return target.page.sheet.render({ force:true });
    const original = target.page._source?.text?.content ?? target.page.text?.content;
    const result = await handoutDialog(DialogV2, t, target.entry, [], ICONS, {
      fields, editing:true, allowSecret:game.user.isGM
    });
    const page = this.valid(key)?.page;
    if (!result || !mayEdit(page)) return;
    if ((page._source?.text?.content ?? page.text?.content) !== original || page.name !== fields.name ||
      page.flags?.[ID]?.layout !== fields.layout) {
      throw new Error("The journal page changed while editing.");
    }
    const input = Object.fromEntries(result);
    input.image ??= fields.image;
    if (!game.user.isGM) input.secret = fields.secret;
    const update = handoutPage(input, t, urlOptions());
    if (!update) return;
    await page.update({ name:update.name, text:update.text, [`flags.${ID}.layout`]:update.flags[ID].layout });
    this.index = null;
    await this.render();
  }

  async reorderPage(sourceKey, targetKey, sortBefore) {
    if (!game.user.isGM) return;
    const source = this.valid(sourceKey);
    const target = this.valid(targetKey);
    if (!source?.page || !target?.page || source.entry !== target.entry || source.page === target.page) return;
    const updates = pageOrderUpdates(source.entry.pages, source.page.id, target.page.id, sortBefore);
    if (!updates.length) return;
    await source.entry.updateEmbeddedDocuments("JournalEntryPage", updates);
    this.index = null;
    await this.render();
  }

  journalFolders() {
    return (game.folders?.filter(folder => folder.type === "JournalEntry") ?? [])
      .sort((a, b) => folderPath(a).localeCompare(folderPath(b)));
  }

  async movePage(key, { destinationKey, newRecord = false } = {}) {
    const source = this.valid(key);
    if (!game.user.isGM || !source?.page) return;
    const journals = [...game.journal].filter(entry => entry !== source.entry)
      .sort((a, b) => folderPath(a.folder).localeCompare(folderPath(b.folder)) || a.name.localeCompare(b.name));
    if (!newRecord && !journals.length) { ui.notifications.warn(t("noDestination")); return; }

    const result = newRecord ? await moveFolderDialog(DialogV2, t, source.page, this.journalFolders(), true) :
      await movePageDialog(DialogV2, t, source.page, journals, this.valid(destinationKey)?.entry.id);
    if (!result || !game.user.isGM || this.valid(key)?.page !== source.page) return;
    let destination;
    if (newRecord) {
      const folder = result.get("folder");
      if (folder && !this.journalFolders().some(item => item.id === folder)) return;
      const name = String(result.get("name") ?? "").trim();
      if (!name) return;
      destination = await foundry.documents.JournalEntry.implementation.create({
        name, folder:folder || null, ownership:{ default:0 }
      });
    } else {
      destination = game.journal.get(result.get("destination"));
      if (!destination || destination === source.entry || !journals.some(entry => entry.id === destination.id)) return;
    }
    if (!destination) return;
    let moved;
    try {
      moved = await transferJournalPage(source.entry, source.page, destination);
    } catch (error) {
      if (newRecord && !destination.pages.size) await destination.delete();
      throw error;
    }
    const next = keyOf(destination.id, moved.id);
    for (const list of ["tabs", "favorites", "recent"]) {
      this.state[list] = [...new Set(this.state[list].map(saved => saved === key ? next : saved))];
    }
    this.index = null;
    await this.openCreated(destination, moved);
  }

  async moveJournal(key) {
    const target = this.valid(key);
    if (!game.user.isGM || !target || target.page) return;
    const result = await moveFolderDialog(DialogV2, t, target.entry, this.journalFolders());
    if (!result || !game.user.isGM || this.valid(key)?.entry !== target.entry) return;
    const folder = result.get("folder");
    if (folder && !this.journalFolders().some(item => item.id === folder)) return;
    if ((folder || null) !== (target.entry.folder?.id ?? null)) await target.entry.update({ folder:folder || null });
    this.index = null;
    await this.render();
  }

  contextActions(key) {
    const target = this.valid(key);
    if (!target) return [];
    const doc = target.page ?? target.entry;
    const native = label => game.i18n.localize(label);
    const actions = [];
    const add = (label, icon, callback, edit = false, gm = false) => actions.push({
      label, icon, callback:() => this.runDialog(() => {
        const current = this.valid(key);
        if (!current || (current.page ?? current.entry) !== doc || (edit && !mayEdit(doc)) || (gm && !game.user.isGM)) return;
        return callback();
      })
    });
    add(t("native"), "fa-arrow-up-right-from-square", () => this.openNative(key));
    if (mayEdit(doc)) {
      if (target.page) add(t("nativeEdit"), "fa-pen", () => doc.sheet.render(doc.sheet.isV2 === false ? true : { force:true }), true);
      add(t("ownership"), "fa-users", () => new foundry.applications.apps.DocumentOwnershipConfig({ document:doc }).render({ force:true }), true);
      add(native("DELETE"), "fa-trash", () => this.deleteHandout(key), true);
    }
    if (game.user.isGM) {
      if (target.page) {
        add(t("movePage"), "fa-file-export", () => this.movePage(key), true, true);
        add(t("movePageToFolder"), "fa-folder-plus", () => this.movePage(key, { newRecord:true }), true, true);
      } else {
        add(t("moveJournalToFolder"), "fa-folder-open", () => this.moveJournal(key), true, true);
        add(native("SIDEBAR.Import"), "fa-file-import", () => doc.importFromJSONDialog(), true, true);
        add(native("SIDEBAR.Export"), "fa-file-export", () => doc.exportToJSON(), true, true);
      }
    }
    return actions;
  }

  async deleteHandout(key) {
    const target = this.valid(key);
    if (!target || !mayEdit(target.page ?? target.entry)) return;
    const document = target.page ?? target.entry;
    const confirmed = await DialogV2.confirm({
      window:{ title:game.i18n.localize("DELETE") },
      content:`<p>${escape(t("confirmDelete"))}</p><p><strong>${escape(document.name)}</strong></p>`,
      modal:true, rejectClose:false
    });
    const current = confirmed && this.valid(key);
    if (!current || (current.page ?? current.entry) !== document || !mayEdit(document)) return;
    if (current.page) await current.entry.deleteEmbeddedDocuments("JournalEntryPage", [current.page.id]);
    else await current.entry.delete();
    this.index = null;
    this.state.tabs = this.state.tabs.filter(tab => current.page ? tab !== key : !tab.startsWith(current.entry.id + ":"));
    if (this.state.active === key) this.state.active = current.page ? keyOf(current.entry.id) : this.state.tabs.at(-1) ?? "";
    this.persist();
    await this.render();
  }

  async openCreated(entry, page) {
    this.index = null;
    this.query = "";
    this.type = "";
    this.folder = "*";
    this.panel = "library";
    return openJournal(entry, page?.id);
  }

  pageImage(page, { base, route } = urlOptions()) {
    const content = page.type === "text" ? readableFragment(page.text?.content, false).content : null;
    const image = content?.querySelector(".ajm-profile-art img") ?? content?.querySelector("img[src]");
    return mediaUrl(page.type === "image" ? page.src : image?.getAttribute("src"), base, route);
  }

  async showPage(key) {
    if (!game.user.isGM) return;
    const page = this.valid(key)?.page;
    if (!page) return;
    const users = eligibleRecipients(game.users);
    if (!users.length) { ui.notifications.info(t("noPlayers")); return; }
    const image = this.pageImage(page);
    const result = await audienceDialog(DialogV2, t, page.name, users, Boolean(image));
    if (!result || !game.user.isGM || this.valid(key)?.page !== page) return;
    const selected = selectedRecipients(game.users, result.getAll("users"));
    if (!selected.length) return;
    if (result.has("grant")) {
      const updates = pageObserverUpdates(page, game.users, selected, CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER);
      if (Object.keys(updates).length) await page.update(updates);
      await queueSharing(page.parent.id);
    }
    const force = result.has("force");
    if (image && result.has("image")) {
      const url = new URL(image);
      const src = url.origin === new URL(document.baseURI).origin ? url.pathname + url.search + url.hash : image;
      const popout = new foundry.applications.apps.ImagePopout({ src, uuid:page.uuid, window:{title:page.name} });
      return popout.shareImage({ image:src, title:page.name, uuid:page.uuid, users:selected });
    }
    const Journal = foundry.documents.collections.Journal;
    const shared = [...game.journal].find(entry => {
      const source = sharedSource(entry);
      return source?.entryId === page.parent.id && source.pageId === page.id;
    });
    const viaSidebar = selected.filter(id => canRead(shared, game.users.get(id)));
    const direct = selected.filter(id => !viaSidebar.includes(id) && (force || canRead(page, game.users.get(id))));
    if (viaSidebar.length) await Journal.show(shared, { users:viaSidebar });
    if (direct.length) await Journal.show(page, { users:direct, force });
    if (!viaSidebar.length && !direct.length) ui.notifications.warn(t("noPageAccess"));
  }

  async openImage(key, element) {
    const page = this.valid(key)?.page;
    if (!page) return;
    const { base, route } = urlOptions();
    const src = mediaUrl(element.getAttribute("src"), base, route);
    if (!src) return;
    const popout = new foundry.applications.apps.ImagePopout({
      src, uuid:page.uuid, caption:page.type === "image" ? page.image?.caption : "",
      window:{ title:page.name }
    });
    return popout.render({ force:true });
  }

  async runDialog(action) {
    if (this.dialogPending) return;
    this.dialogPending = true;
    try { await action(); }
    catch (error) { console.error(ID, error); ui.notifications.warn(t("actionFailed")); }
    finally { this.dialogPending = false; }
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const root = this.element.querySelector(".ajm");
    bindJournalMenu(root, key => this.contextActions(key));
    if (game.user.isGM) bindPageDrag(root, {
      reorder:(source, target, before) => this.runDialog(() => this.reorderPage(source, target, before)),
      transfer:(source, target) => this.runDialog(() => this.movePage(source, { destinationKey:target }))
    });
    const video = root.querySelector("video[data-ajm-timestamp]");
    video?.addEventListener("loadedmetadata", () => {
      const volume = Number(video.dataset.ajmVolume);
      if (Number.isFinite(volume)) video.volume = volume;
      const start = Number(video.dataset.ajmTimestamp);
      if (start > 0 && start < video.duration) video.currentTime = start;
    }, { once: true });
    const input = root.querySelector("input[type=search]");
    for (const filter of root.querySelectorAll("select[data-ajm-filter]")) {
      filter.addEventListener("change", () => {
        if (filter.dataset.ajmFilter === "type") this.type = filter.value;
        else this.folder = filter.value;
        this.render();
      });
    }
    const reader = root.querySelector("[data-reading-key]");
    if (reader) {
      for (const img of reader.querySelectorAll(".ajm-handout img")) {
        img.tabIndex = 0;
        img.setAttribute("role", "button");
        img.setAttribute("aria-label", img.alt ? `${t("openImage")} · ${img.alt}` : t("openImage"));
        img.title = t("openImage");
        const view = event => {
          event.preventDefault();
          event.stopPropagation();
          this.runDialog(() => this.openImage(reader.dataset.readingKey, img));
        };
        img.addEventListener("click", view);
        img.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") view(event); });
      }
    }
    if (this.searchPosition !== null) {
      input.focus({ preventScroll: true });
      this.searchPosition = null;
    }
    input.addEventListener("input", () => {
      this.query = input.value;
      clearTimeout(this.searchTimer);
      this.searchTimer = setTimeout(() => {
        this.searchPosition = input === input.ownerDocument.activeElement;
        if (!this.searchPosition) this.searchPosition = null;
        if (this.rendered) this.render();
      }, 140);
    });
    root.addEventListener("click", event => {
      const button = event.target.closest("button[data-action-key]");
      if (!button) return;
      const { actionKey, key } = button.dataset;
      if (actionKey === "npc-tab") {
        const sheet = button.closest(".ajm-npc");
        for (const tab of sheet.querySelectorAll("[data-npc-tab]")) tab.setAttribute("aria-pressed", String(tab === button));
        for (const panel of sheet.querySelectorAll("[data-npc-panel]")) panel.hidden = panel.dataset.npcPanel !== key;
        return;
      }
      if (actionKey === "create" || actionKey === "add") return this.runDialog(() => this.createHandout(key));
      if (actionKey === "delete") return this.runDialog(() => this.deleteHandout(key));
      if (actionKey === "edit") return this.runDialog(() => this.editHandout(key));
      if (actionKey === "show") return this.runDialog(() => this.showPage(key));
      if (actionKey === "focus") { this.focusMode = !this.focusMode; return this.render(); }
      if (actionKey === "open" || actionKey === "page") return this.activate(key, actionKey === "page");
      if (actionKey === "native") {
        this.openNative(key).catch(error => { console.error(ID, error); ui.notifications.warn(t("unavailable")); });
        return;
      }
      if (actionKey === "panel") {
        this.panel = key;
        this.query = "";
        return this.render();
      }
      if (actionKey === "close") {
        this.state.tabs = this.state.tabs.filter(id => id !== key);
        if (this.state.active === key) this.state.active = this.state.tabs.at(-1) ?? "";
      }
      if (actionKey === "bookmark" && this.valid(key)) {
        this.state.favorites = this.state.favorites.includes(key) ? this.state.favorites.filter(id => id !== key) :
          [key, ...this.state.favorites].slice(0, 40);
      }
      this.persist();
      this.render();
    });
  }

  _onClose(options) {
    clearTimeout(this.searchTimer);
    clearTimeout(this.rebuildTimer);
    this.rebuildTimer = null;
    this.index = null;
    return super._onClose(options);
  }
}

// The active GM serializes writes. Player clients only consume the native journals.
let sharing = Promise.resolve();
function queueSharing(entryId) {
  if (!game.user.isGM || (game.users.activeGM?.id ?? game.user.id) !== game.user.id) return Promise.resolve();
  const ids = entryId ? [entryId] : [...new Set([...game.journal].map(entry => sharedSource(entry)?.entryId ?? entry.id))];
  sharing = sharing.catch(() => {}).then(async () => {
    for (const id of ids) {
      try {
        await reconcileSharedJournal({
          journals:game.journal, users:game.users, entryId:id,
          observer:CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER,
          create:data => foundry.documents.JournalEntry.implementation.create(data)
        });
      } catch (error) {
        console.error(ID, "Shared journal synchronization failed", id, error);
        ui.notifications.warn(t("actionFailed"));
      }
    }
  });
  return sharing;
}

let workspace;
function openWorkspace() {
  workspace ??= new JournalWorkspace();
  return workspace.render({ force: true });
}

async function openJournal(entry, pageId) {
  const target = { entryId: entry.id, pageId };
  if (!resolveTarget(game.journal, target, game.user)) return false;
  workspace ??= new JournalWorkspace();
  workspace.index ??= buildIndex(game.journal, game.user);
  const key = keyOf(entry.id, pageId);
  if (!workspace.row(key)) workspace.index = buildIndex(game.journal, game.user);
  if (!workspace.row(key)) return false;
  await workspace.activate(key);
  return true;
}

const ArkhronSheet = journalSheet(NativeJournalSheet, {
  isEnabled: () => game.ready && game.settings.get(ID, "defaultReader"),
  isWorldEntry: entry => !entry.pack && !(game.user.isGM && sharedSource(entry)) && game.journal.get(entry.id) === entry,
  open: openJournal
});

Hooks.once("init", () => {
  game.settings.register(ID, "language", {
    name: "Journal Manager — Language", scope: "client", config: true, choices: LANGUAGES, type: String, default: "en",
    onChange: () => workspace?.invalidate()
  });
  game.settings.register(ID, "workspace", { scope: "client", config: false, type: Object, default: {} });
  game.settings.register(ID, "defaultReader", {
    name: t("defaultReader"), hint: t("defaultHint"), scope: "world", config: true,
    type: Boolean, default: true, requiresReload: true
  });
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.JournalEntry, ID, ArkhronSheet, {
    label: "Arkhron - Journal Manager", makeDefault: game.settings.get(ID, "defaultReader")
  });
  Handlebars.registerHelper("ajmT", t);
});

Hooks.once("ready", () => {
  game.modules.get(ID).api = { openWorkspace };
  Hooks.on("getSceneControlButtons", controls => {
    if (!game.modules.get(HUB)?.active) return;
    const maxOrder = rows => Math.max(-1, ...Object.values(rows).map(row => Number(row.order)).filter(Number.isFinite));
    const group = controls[HUB] ??= { name: HUB, title:"Arkhron — Hub", icon:"fa-solid fa-dragon", order:maxOrder(controls)+1, visible:true, tools:{} };
    group.tools["arkhron-hub-journals"] = {
      name:"arkhron-hub-journals", title:t("title"), icon:"fa-solid fa-book-open", order:maxOrder(group.tools)+1,
      button:true, visible:true, onChange: openWorkspace
    };
  });
  for (const event of documentHooks) Hooks.on(event, () => workspace?.invalidate());
  for (const event of ["createJournalEntry", "updateJournalEntry", "deleteJournalEntry"]) {
    Hooks.on(event, entry => { if (!sharedSource(entry)) queueSharing(entry.id); });
  }
  for (const event of ["createJournalEntryPage", "updateJournalEntryPage", "deleteJournalEntryPage"]) {
    Hooks.on(event, page => { if (page.parent && !sharedSource(page.parent)) queueSharing(page.parent.id); });
  }
  for (const event of ["createUser", "deleteUser"]) Hooks.on(event, () => queueSharing());
  Hooks.on("updateUser", (_user, changes) => { if ("role" in changes) queueSharing(); });
  queueSharing();
  ui.controls?.render({ reset: true });
});
