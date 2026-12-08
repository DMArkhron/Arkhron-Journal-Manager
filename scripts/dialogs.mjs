import { escape, HANDOUT_TYPES } from "./handouts.mjs";

function form(Dialog, title, content, action, cancel) {
  return Dialog.wait({
    window:{ title }, classes:["ajm-dialog"], position:{ width:570 },
    content:`<div class="ajm-dialog-body">${content}</div>`,
    buttons:[
      { action:"accept", label:action, default:true, callback:(_event,button) =>
        button.form.reportValidity() ? new FormData(button.form) : null },
      { action:"cancel", label:cancel, callback:() => null }
    ],
    rejectClose:false
  });
}

export function handoutDialog(Dialog, t, entry, folders, icons) {
  const types = HANDOUT_TYPES.map((key,i) => `<label><input type="radio" name="layout" value="${key}" ${i===0?"checked":""}>
    <span><i class="fa-solid ${icons[key]}" aria-hidden="true"></i> ${escape(t(key))}</span></label>`).join("");
  const destination = entry ? `<p class="ajm-dialog-context"><i class="fa-solid fa-book" aria-hidden="true"></i> ${escape(entry.name)}</p>` :
    `<label>${escape(t("folder"))}<select name="folder"><option value="">${escape(t("unfiled"))}</option>
      ${folders.map(folder=>`<option value="${escape(folder.id)}">${escape(folder.name)}</option>`).join("")}</select></label>`;
  return form(Dialog, t(entry ? "addPage" : "newHandout"), `${destination}
    <fieldset class="ajm-layout-options"><legend>${escape(t("layout"))}</legend>${types}</fieldset>
    <div class="ajm-dialog-fields">
      <label>${escape(t("name"))}<input name="name" required maxlength="120"></label>
      <label>${escape(t("subtitle"))}<input name="subtitle" maxlength="160"></label>
    </div>
    <label>${escape(t("portrait"))}<file-picker type="image" name="image"></file-picker></label>
    <label>${escape(t("description"))}<textarea name="description" rows="4"></textarea></label>
    <details><summary>${escape(t("extraDetails"))}</summary>
      <label>${escape(t("extraNotes"))}<textarea name="notes" rows="3"></textarea></label>
      <label>${escape(t("privateNotes"))}<textarea name="secret" rows="3"></textarea></label>
    </details>`, t("create"), t("cancel"));
}

export function audienceDialog(Dialog, t, title, users) {
  const options = users.map(user => `<label class="ajm-audience"><input type="checkbox" name="users" value="${escape(user.id)}" checked>
    <span>${escape(user.name)}</span></label>`).join("");
  return form(Dialog, t("show"), `<p class="ajm-dialog-context"><i class="fa-solid fa-book-open" aria-hidden="true"></i> ${escape(title)}</p>
    <fieldset><legend>${escape(t("audience"))}</legend>${options}</fieldset>
    <label class="ajm-audience"><input type="checkbox" name="force"><span>${escape(t("showWithoutAccess"))}</span></label>`, t("show"), t("cancel"));
}
