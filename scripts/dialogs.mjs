import { escape, HANDOUT_TYPES, handoutLabels } from "./handouts.mjs";

import { folderPath } from "./organizer.mjs";

function collectForm(form) {
  if (!form.reportValidity()) return null;
  const editors = form.querySelectorAll("prose-mirror[name]");
  for (const editor of editors) if (typeof editor.isDirty === "function" && editor.isDirty()) editor.save();
  const data = new FormData(form);
  for (const editor of editors) if (typeof editor.value === "string") data.set(editor.name, editor.value);
  for (const picker of form.querySelectorAll("file-picker[name]")) {
    const path = picker.input?.value ?? picker.value;
    if (typeof path === "string") data.set(picker.getAttribute("name"), path);
  }
  return data;
}

function form(Dialog, title, content, action, cancel, handout = false) {
  return Dialog.wait({
    window:{ title }, classes:handout ? ["ajm-dialog", "ajm-handout-dialog"] : ["ajm-dialog"], position:{ width:handout ? 720 : 570 },
    content:`<div class="ajm-dialog-body">${content}</div>`,
    buttons:[
      { action:"accept", label:action, default:true, callback:(_event,button) => collectForm(button.form) },
      { action:"cancel", label:cancel, callback:() => null }
    ],
    rejectClose:false
  });
}

export function handoutDialog(Dialog, t, entry, folders, icons, { fields = {}, editing = false, allowSecret = false } = {}) {
  const layout = fields.layout ?? "text";
  const nativeTypes = ["text", "image", "video", "pdf"];
  const profiles = layout === "handout" ? HANDOUT_TYPES : HANDOUT_TYPES.filter(key => key !== "handout");
  const cards = keys => keys.map(key => `<label class="ajm-layout-option"><input type="radio" name="layout" value="${key}" ${key===layout?"checked":""}>
    <span><i class="fa-solid ${icons[key]}" aria-hidden="true"></i><strong>${escape(t(key === "image" ? "portrait" : key))}</strong></span></label>`).join("");
  const destination = entry ? "" : `<label>${escape(t("folder"))}<select name="folder"><option value="">${escape(t("unfiled"))}</option>
      ${folders.map(folder=>`<option value="${escape(folder.id)}">${escape(folder.name)}</option>`).join("")}</select></label>`;
  const labels = key => HANDOUT_TYPES.map(type =>
    `<span class="ajm-model-label ajm-model-${type}">${escape(t(handoutLabels[type][key]))}</span>`).join("");
  const editor = key => {
    const Editor = globalThis.customElements?.get("prose-mirror");
    try {
      if (Editor?.create) {
        const value = fields[key] ?? "";
        const element = Editor.create({ name:key, value, toggled:false, collaborate:false });
        element.setAttribute("value", value);
        return element.outerHTML;
      }
    } catch (error) {
      console.warn("arkhron-journal-manager", error);
    }
    return `<textarea name="${key}" rows="7">${escape(fields[key])}</textarea>`;
  };
  const privateNotes = allowSecret ? `<div class="ajm-writing-area">${editor("secret")}</div>` : "";
  return form(Dialog, t(editing ? "edit" : entry ? "addPage" : "newHandout"), `
    <input type="hidden" name="rich" value="true">
    <section class="ajm-dialog-model" aria-label="${escape(t("layout"))}">
      <span class="ajm-field-label">${escape(t("layout"))}</span>
      <div class="ajm-layout-options" role="radiogroup" aria-label="${escape(t("layout"))}">${editing ? cards(profiles) : cards(nativeTypes)}</div>
      ${editing ? "" : `<span class="ajm-field-label">${escape(t("profiles"))}</span>
        <div class="ajm-layout-options" role="group">${cards(profiles)}</div>`}
    </section>
    <section class="ajm-handout-fields">
    <div class="ajm-dialog-fields">
      <label>${escape(t("name"))}<input name="name" value="${escape(fields.name)}" required maxlength="120"></label>
      <label class="ajm-profile-field"><span>${labels("subtitle")}</span><input name="subtitle" value="${escape(fields.subtitle)}" maxlength="160"></label>
    </div>
    <div class="ajm-dialog-fields ajm-npc-fields">
      <label>${escape(t("age"))}<input name="age" value="${escape(fields.age)}" maxlength="80"></label>
      <label>${escape(t("location"))}<input name="location" value="${escape(fields.location)}" maxlength="160"></label>
    </div>
    <label class="ajm-image-field">${escape(t("portrait"))}<file-picker type="image" name="image" value="${escape(fields.image)}"></file-picker></label>
    <label class="ajm-video-field">${escape(t("video"))}<file-picker type="video" name="video"></file-picker></label>
    <label class="ajm-pdf-field">PDF<file-picker type="any" name="pdf"></file-picker></label>
    <label class="ajm-caption-field">${escape(t("caption"))}<input name="caption"></label>
    ${destination}
    </section>
    <section class="ajm-writing-area ajm-description-field" aria-label="${escape(t("description"))}">
      <strong>${escape(t("description"))}</strong>${editor("description")}
    </section>
    <details class="ajm-profile-field">
      <summary>${labels("notes")}</summary><div class="ajm-writing-area">${editor("notes")}</div>
    </details>
    ${privateNotes ? `<details class="ajm-profile-field" ${fields.secret ? "open" : ""}><summary>${escape(t("privateNotes"))}</summary>${privateNotes}</details>` : ""}
    `, t(editing ? "save" : "create"), t("cancel"), true);
}

export function audienceDialog(Dialog, t, title, users, hasImage = false) {
  const options = users.map(user => `<label class="ajm-audience"><input type="checkbox" name="users" value="${escape(user.id)}" checked>
    <span>${escape(user.name)}</span></label>`).join("");
  return form(Dialog, t("show"), `<p class="ajm-dialog-context"><i class="fa-solid fa-book-open" aria-hidden="true"></i> ${escape(title)}</p>
    <fieldset><legend>${escape(t("audience"))}</legend>${options}</fieldset>
    ${hasImage ? `<label class="ajm-audience"><input type="checkbox" name="image" checked><span>${escape(t("sharePortrait"))}</span></label>` : ""}
    <label class="ajm-audience"><input type="checkbox" name="grant"><span>${escape(t("grantPage"))}</span></label>
    <label class="ajm-audience"><input type="checkbox" name="force"><span>${escape(t("showWithoutAccess"))}</span></label>`, t("show"), t("cancel"));
}

export function movePageDialog(Dialog, t, page, destinations, selectedId) {
  const groups = new Map();
  for (const entry of destinations) {
    const path = folderPath(entry.folder) || t("unfiled");
    if (!groups.has(path)) groups.set(path, []);
    groups.get(path).push(entry);
  }
  return form(Dialog, t("movePage"), `
    <p class="ajm-dialog-context">${escape(page.name)}</p>
    <label>${escape(t("moveDestination"))}<select name="destination" required autofocus>
      <option value=""></option>
      ${[...groups].map(([path, entries]) => `<optgroup label="${escape(path)}">${entries.map(entry =>
        `<option value="${escape(entry.id)}" ${entry.id === selectedId ? "selected" : ""}>${escape(entry.name)}</option>`).join("")}</optgroup>`).join("")}
    </select></label>
    <p>${escape(t("moveNotice"))}</p>`, t("movePage"), t("cancel"));
}

export function moveFolderDialog(Dialog, t, document, folders, newRecord = false) {
  const currentFolder = newRecord ? "" : document.folder?.id ?? "";
  return form(Dialog, t(newRecord ? "movePageToFolder" : "moveJournalToFolder"), `
    <p class="ajm-dialog-context">${escape(document.name)}</p>
    ${newRecord ? `<label>${escape(t("moveNewRecord"))}<input name="name" required maxlength="120" value="${escape(document.name)}"></label>` : ""}
    <label>${escape(t("folder"))}<select name="folder">
      <option value="">${escape(t("unfiled"))}</option>
      ${folders.map(folder => `<option value="${escape(folder.id)}" ${folder.id === currentFolder ? "selected" : ""}>${escape(folderPath(folder))}</option>`).join("")}
    </select></label>
    ${newRecord ? `<p>${escape(t("moveNotice"))}</p>` : ""}`, t("save"), t("cancel"));
}
