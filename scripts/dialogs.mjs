import { escape, HANDOUT_TYPES, handoutLabels } from "./handouts.mjs";

function collectForm(form) {
  if (!form.reportValidity()) return null;
  const editors = form.querySelectorAll("prose-mirror[name]");
  for (const editor of editors) editor.save?.();
  const data = new FormData(form);
  for (const editor of editors) if (typeof editor.value === "string") data.set(editor.name, editor.value);
  for (const picker of form.querySelectorAll("file-picker[name]")) {
    const path = picker.input?.value ?? picker.value;
    if (typeof path === "string") data.set(picker.getAttribute("name"), path);
  }
  return data;
}

function form(Dialog, title, content, action, cancel) {
  return Dialog.wait({
    window:{ title }, classes:["ajm-dialog"], position:{ width:570 },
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
  const editor = key => `<prose-mirror name="${key}" value="${escape(fields[key])}"></prose-mirror>`;
  const privateNotes = allowSecret ? `<label><span><i class="fa-solid fa-lock" aria-hidden="true"></i> ${escape(t("privateNotes"))}</span>${editor("secret")}</label>` : "";
  return form(Dialog, t(editing ? "edit" : entry ? "addPage" : "newHandout"), `
    <input type="hidden" name="rich" value="true">
    <section class="ajm-dialog-model" aria-label="${escape(t("layout"))}">
      <span class="ajm-field-label">${escape(t("layout"))}</span>
      <div class="ajm-layout-options" role="radiogroup" aria-label="${escape(t("layout"))}">${editing ? cards(profiles) : cards(nativeTypes)}</div>
      ${editing ? "" : `<span class="ajm-field-label">${escape(t("profiles"))}</span>
        <div class="ajm-layout-options" role="group">${cards(profiles)}</div>`}
    </section>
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
    <label class="ajm-description-field">${escape(t("description"))}${editor("description")}</label>
    <label class="ajm-profile-field"><span>${labels("notes")}</span>${editor("notes")}</label>
    ${privateNotes ? `<details class="ajm-profile-field" ${fields.secret ? "open" : ""}><summary>${escape(t("privateNotes"))}</summary>${privateNotes}</details>` : ""}
    ${destination}`, t(editing ? "save" : "create"), t("cancel"));
}

export function audienceDialog(Dialog, t, title, users) {
  const options = users.map(user => `<label class="ajm-audience"><input type="checkbox" name="users" value="${escape(user.id)}" checked>
    <span>${escape(user.name)}</span></label>`).join("");
  return form(Dialog, t("show"), `<p class="ajm-dialog-context"><i class="fa-solid fa-book-open" aria-hidden="true"></i> ${escape(title)}</p>
    <fieldset><legend>${escape(t("audience"))}</legend>${options}</fieldset>
    <label class="ajm-audience"><input type="checkbox" name="force"><span>${escape(t("showWithoutAccess"))}</span></label>`, t("show"), t("cancel"));
}
