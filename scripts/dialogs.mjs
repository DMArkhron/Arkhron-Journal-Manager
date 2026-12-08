import { escape, HANDOUT_TYPES, handoutLabels } from "./handouts.mjs";

function collectForm(form) {
  if (!form.reportValidity()) return null;
  const data = new FormData(form);
  const picker = form.querySelector('file-picker[name="image"]');
  // Read the path shown by Foundry's picker, including a deliberate clear.
  const image = picker?.input?.value ?? picker?.value;
  if (typeof image === "string") data.set("image", image);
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
  const layout = fields.layout ?? "npc";
  const types = HANDOUT_TYPES.map(key => `<label class="ajm-layout-option"><input type="radio" name="layout" value="${key}" ${key===layout?"checked":""}>
    <span><i class="fa-solid ${icons[key]}" aria-hidden="true"></i><strong>${escape(t(key))}</strong></span></label>`).join("");
  const destination = entry ? "" : `<label>${escape(t("folder"))}<select name="folder"><option value="">${escape(t("unfiled"))}</option>
      ${folders.map(folder=>`<option value="${escape(folder.id)}">${escape(folder.name)}</option>`).join("")}</select></label>`;
  const labels = key => HANDOUT_TYPES.map(type =>
    `<span class="ajm-model-label ajm-model-${type}">${escape(t(handoutLabels[type][key]))}</span>`).join("");
  const privateNotes = allowSecret ? `<label><span><i class="fa-solid fa-lock" aria-hidden="true"></i> ${escape(t("privateNotes"))}</span><textarea name="secret" rows="3">${escape(fields.secret)}</textarea></label>` : "";
  return form(Dialog, t(editing ? "edit" : entry ? "addPage" : "newHandout"), `
    <section class="ajm-dialog-model" aria-label="${escape(t("layout"))}">
      <span class="ajm-field-label">${escape(t("layout"))}</span>
      <div class="ajm-layout-options" role="radiogroup" aria-label="${escape(t("layout"))}">${types}</div>
    </section>
    <div class="ajm-dialog-fields">
      <label>${escape(t("name"))}<input name="name" value="${escape(fields.name)}" required maxlength="120"></label>
      <label><span>${labels("subtitle")}</span><input name="subtitle" value="${escape(fields.subtitle)}" maxlength="160"></label>
    </div>
    <label>${escape(t("portrait"))}<file-picker type="image" name="image" value="${escape(fields.image)}"></file-picker></label>
    <label>${escape(t("description"))}<textarea name="description" rows="4">${escape(fields.description)}</textarea></label>
    <label><span>${labels("notes")}</span><textarea name="notes" rows="3">${escape(fields.notes)}</textarea></label>
    ${privateNotes ? `<details ${fields.secret ? "open" : ""}><summary>${escape(t("privateNotes"))}</summary>${privateNotes}</details>` : ""}
    ${destination}`, t(editing ? "save" : "create"), t("cancel"));
}

export function audienceDialog(Dialog, t, title, users) {
  const options = users.map(user => `<label class="ajm-audience"><input type="checkbox" name="users" value="${escape(user.id)}" checked>
    <span>${escape(user.name)}</span></label>`).join("");
  return form(Dialog, t("show"), `<p class="ajm-dialog-context"><i class="fa-solid fa-book-open" aria-hidden="true"></i> ${escape(title)}</p>
    <fieldset><legend>${escape(t("audience"))}</legend>${options}</fieldset>
    <label class="ajm-audience"><input type="checkbox" name="force"><span>${escape(t("showWithoutAccess"))}</span></label>`, t("show"), t("cancel"));
}
