import { mediaUrl } from "./reader.mjs";

export const HANDOUT_TYPES = ["npc", "place", "handout"];
export const escape = value => String(value ?? "").replace(/[&<>"']/g, ch =>
  ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[ch]);
const paragraphs = value => String(value ?? "").trim().split(/\r?\n+/).filter(Boolean)
  .map(line => `<p>${escape(line)}</p>`).join("");

export function handoutPage(input, t, options) {
  const name = String(input.name ?? "").trim().slice(0,120);
  if (!name) return null;
  const layout = HANDOUT_TYPES.includes(input.layout) ? input.layout : "handout";
  const raw = String(input.image ?? "").trim();
  // Keep local paths portable across Foundry hosts.
  const image = mediaUrl(raw, options.base, options.route) ? raw : "";
  const subtitle = String(input.subtitle ?? "").trim();
  const description = paragraphs(input.description);
  const notes = paragraphs(input.notes);
  const secret = paragraphs(input.secret);
  const details = notes ? `<h2>${escape(t(layout === "npc" ? "roleplay" : layout === "place" ? "pointsOfInterest" : "notes"))}</h2>${notes}` : "";
  const art = image ? `<figure class="ajm-profile-art"><img src="${escape(image)}" alt="${escape(name)}"></figure>` : "";
  const privateNotes = secret ? `<section class="secret"><h2>${escape(t("privateNotes"))}</h2>${secret}</section>` : "";
  const html = `<section class="${image ? "ajm-profile" : "ajm-profile-simple"}">${art}<div class="ajm-profile-body">
    ${subtitle ? `<p class="ajm-profile-subtitle">${escape(subtitle)}</p>` : ""}${description}${details}${privateNotes}</div></section>`;
  return {
    name, type:"text", text:{ format:1, content:html },
    flags:{ "arkhron-journal-manager":{ layout } }
  };
}

export function eligibleRecipients(users) {
  return [...users].filter(user => user.active && !user.isGM);
}

export function selectedRecipients(users, selected) {
  const available = new Set(eligibleRecipients(users).map(user => user.id));
  return [...new Set(selected)].filter(id => available.has(id));
}
