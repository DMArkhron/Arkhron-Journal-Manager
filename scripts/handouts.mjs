import { canRead } from "./index.mjs";
import { mediaUrl } from "./reader.mjs";
import { LANGUAGES, translate } from "./i18n.mjs";

export const HANDOUT_TYPES = ["npc", "place", "treasure", "handout"];
const ID = "arkhron-journal-manager";
export const handoutLabels = {
  npc: { subtitle:"occupation", notes:"roleplay" },
  place: { subtitle:"region", notes:"pointsOfInterest" },
  treasure: { subtitle:"price", notes:"notes" },
  handout: { subtitle:"handoutSubtitle", notes:"notes" }
};
export const escape = value => String(value ?? "").replace(/[&<>"']/g, ch =>
  ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[ch]);
export const paragraphs = value => String(value ?? "").trim().split(/\r?\n+/).filter(Boolean)
  .map(line => `<p>${escape(line)}</p>`).join("");

export function handoutPage(input, t, options) {
  const name = String(input.name ?? "").trim().slice(0,120);
  if (!name) return null;
  const body = key => input.rich ? String(input[key] ?? "").trim() : paragraphs(input[key]);
  if (["text", "image", "video", "pdf"].includes(input.layout)) {
    const type = input.layout;
    if (type === "text") return { name, type, text:{ format:1, content:body("description") } };
    const src = String(input[type] ?? "").trim();
    if (src && !mediaUrl(src, options.base, options.route)) return null;
    return { name, type, src, ...(type === "image" ? { image:{caption:String(input.caption ?? "").trim()} } : {}) };
  }
  const layout = HANDOUT_TYPES.includes(input.layout) ? input.layout : "handout";
  const raw = String(input.image ?? "").trim();
  // Keep local paths portable across Foundry hosts.
  const image = mediaUrl(raw, options.base, options.route) ? raw : "";
  const subtitle = String(input.subtitle ?? "").trim();
  const description = body("description");
  const notes = body("notes");
  const secret = body("secret");
  const section = (kind, label, body) => body ? `<section class="ajm-profile-${kind}"><h2>${escape(t(label))}</h2>${body}</section>` : "";
  const identity = layout === "npc" ? section("age", "age", paragraphs(input.age)) +
    section("location", "location", paragraphs(input.location)) : "";
  const details = section("notes", handoutLabels[layout].notes, notes);
  const art = image ? `<figure class="ajm-profile-art"><img src="${escape(image)}" alt="${escape(name)}"></figure>` : "";
  const privateNotes = secret ? `<section class="secret"><h2>${escape(t("privateNotes"))}</h2>${secret}</section>` : "";
  const html = `<section class="${image ? "ajm-profile" : "ajm-profile-simple"}">${art}<div class="ajm-profile-body">
    ${subtitle ? `<p class="ajm-profile-subtitle">${escape(subtitle)}</p>` : ""}${identity}${section("description", "description", description)}${details}${privateNotes}</div></section>`;
  return {
    name, type:"text", text:{ format:1, content:html },
    flags:{ [ID]:{ layout } }
  };
}

// Read the native document as the source of truth. Use the native editor for
// any markup the plain-text fields cannot round-trip.
export function readHandout(page, dom = document) {
  const layout = page?.flags?.[ID]?.layout;
  if (page?.type !== "text" || !HANDOUT_TYPES.includes(layout)) return null;
  const fields = { name:page.name, layout, rich:true, subtitle:"", age:"", location:"", image:"", description:"", notes:"", secret:"" };
  const html = page.text?.content?.trim();
  if (!html) return fields;
  const template = dom.createElement("template");
  template.innerHTML = html;
  const children = element => [...element.childNodes].filter(node => node.nodeType !== 3 || node.textContent.trim());
  const is = (element, tag, ...classes) => element?.localName === tag &&
    (classes.length ? element.attributes.length === 1 && classes.includes(element.className) : !element.attributes.length);
  const plain = (element, tag, ...classes) => is(element, tag, ...classes) &&
    children(element).every(node => node.nodeType === 3);
  const text = nodes => nodes.every(node => plain(node, "p")) ? nodes.map(node => node.textContent).join("\n") : null;
  const isHeading = (element, key) => plain(element, "h2") &&
    Object.keys(LANGUAGES).some(language => translate(key, language) === element.textContent);
  const section = (element, key, rich = true) => {
    const [heading, ...body] = children(element);
    if (!isHeading(heading, key)) return null;
    return rich ? body.map(node => node.nodeType === 1 ? node.outerHTML : escape(node.textContent)).join("") : text(body);
  };
  const [profile, ...rest] = children(template.content);
  if (rest.length || !is(profile, "section", "ajm-profile", "ajm-profile-simple")) return null;
  const parts = children(profile);
  if (is(parts[0], "figure", "ajm-profile-art")) {
    const [img, ...other] = children(parts.shift());
    if (other.length || img?.localName !== "img" || !img.hasAttribute("src") ||
      [...img.attributes].some(attr => !["src", "alt"].includes(attr.name))) return null;
    const alt = img.getAttribute("alt");
    if (alt && alt !== page.name) return null;
    fields.image = img.getAttribute("src");
  }
  if (parts.length !== 1 || !is(parts[0], "div", "ajm-profile-body")) return null;
  const body = children(parts[0]);
  if (plain(body[0], "p", "ajm-profile-subtitle")) fields.subtitle = body.shift().textContent;
  if (layout === "npc") {
    for (const key of ["age", "location"]) {
      if (is(body[0], "section", "ajm-profile-" + key)) fields[key] = section(body.shift(), key, false);
    }
  }
  if (is(body.at(-1), "section", "secret")) fields.secret = section(body.pop(), "privateNotes");
  // v0.3.0 used bare paragraphs separated by the optional notes heading.
  if (body.every(node => plain(node, "p") || plain(node, "h2"))) {
    const split = body.findIndex(node => node.localName === "h2");
    fields.description = paragraphs(text(split < 0 ? body : body.slice(0, split)));
    if (split >= 0) {
      if (!isHeading(body[split], handoutLabels[layout].notes)) return null;
      fields.notes = paragraphs(text(body.slice(split + 1)));
    }
  } else {
    if (is(body[0], "section", "ajm-profile-description")) fields.description = section(body.shift(), "description");
    if (is(body[0], "section", "ajm-profile-notes")) fields.notes = section(body.shift(), handoutLabels[layout].notes);
    if (body.length) return null;
  }
  return Object.values(fields).includes(null) ? null : fields;
}

export async function createJournalHandout(Journal, schema, folder) {
  const entry = await Journal.create({ name:schema.name, folder, ownership:{default:0}, pages:[schema] });
  if (!entry) return null;
  const page = entry.pages.contents[0] ?? (await entry.createEmbeddedDocuments("JournalEntryPage", [schema]))[0];
  return { entry, page };
}

export function eligibleRecipients(users) {
  return [...users].filter(user => user.active && !user.isGM);
}

export function selectedRecipients(users, selected) {
  const available = new Set(eligibleRecipients(users).map(user => user.id));
  return [...new Set(selected)].filter(id => available.has(id));
}

export async function transferJournalPage(source, page, destination) {
  const data = page.toObject();
  // Category IDs belong to the original journal.
  delete data._id;
  delete data._stats;
  delete data.category;
  data.sort = [...destination.pages].reduce((max, sibling) => Math.max(max, sibling.sort ?? 0), 0) + 100000;
  const [created] = await destination.createEmbeddedDocuments("JournalEntryPage", [data]);
  if (!created) throw new Error("Could not create the page in the destination.");
  try {
    await source.deleteEmbeddedDocuments("JournalEntryPage", [page.id]);
    if (source.pages.get(page.id)) throw new Error("The original page was not removed.");
  } catch (error) {
    // Keep the new page if the original was removed before a post-delete error.
    if (!source.pages.get(page.id)) return created;
    await destination.deleteEmbeddedDocuments("JournalEntryPage", [created.id]);
    throw error;
  }
  return created;
}

export function pageObserverOwnership(page, users, recipients, level) {
  const selected = new Set(recipients);
  return { ...page.ownership, ...Object.fromEntries([...users]
    .filter(user => selected.has(user.id) && !user.isGM && !canRead(page, user))
    .map(user => [user.id, level])) };
}
