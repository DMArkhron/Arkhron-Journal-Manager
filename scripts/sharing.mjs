import { canRead, sharedSource } from "./index.mjs";
import { readableFragment } from "./reader.mjs";

const ID = "arkhron-journal-manager";

export function sharedRecipients(entry, page, users) {
  return [...users].filter(user => !user.isGM && !canRead(entry, user) && canRead(page, user));
}

export function sharedPageData(page, dom) {
  const source = page.toObject();
  const data = { name:source.name, type:source.type };
  for (const field of ["src", "title", "image", "video"]) {
    if (source[field] !== undefined) data[field] = source[field];
  }
  if (source.type === "text") {
    data.text = {
      format:1,
      content:readableFragment(source.text?.content, false, dom).innerHTML
    };
  }
  const layout = source.flags?.[ID]?.layout;
  if (layout) data.flags = { [ID]:{ layout } };
  return data;
}

function ownershipDiff(old, desired) {
  const update = {};
  for (const key of Object.keys(old)) {
    if (!Object.hasOwn(desired, key)) update[`ownership.-=${key}`] = null;
  }
  for (const [key, value] of Object.entries(desired)) {
    if (old[key] !== value) update[`ownership.${key}`] = value;
  }
  return update;
}

async function applyOwnership(entry, desired) {
  const changes = ownershipDiff(entry.ownership, desired);
  if (Object.keys(changes).length) await entry.update(changes);
}

export async function reconcileSharedJournal({ journals, users, create, observer, entryId, dom }) {
  const original = journals.get(entryId);
  if (sharedSource(original)) return;
  const copies = [...journals].filter(entry => sharedSource(entry)?.entryId === entryId);
  const byPage = new Map();
  for (const copy of copies) {
    const { pageId } = sharedSource(copy);
    if (!byPage.has(pageId)) byPage.set(pageId, copy);
    else await applyOwnership(copy, { default:0 });
  }

  for (const [pageId, copy] of byPage) {
    if (!original?.pages.get(pageId)) await applyOwnership(copy, { default:0 });
  }

  const getOwnership = page => Object.fromEntries([["default", 0],
    ...sharedRecipients(original, page, users).map(user => [user.id, observer])]);

  for (const page of original?.pages ?? []) {
    const copy = byPage.get(page.id);
    const ownership = getOwnership(page);
    if (Object.keys(ownership).length === 1) {
      if (copy) await applyOwnership(copy, ownership);
      continue;
    }

    const data = sharedPageData(page, dom);
    if (!copy) {
      const created = await create({
        name:page.name, ownership:{ default:0 }, pages:[data],
        flags:{ [ID]:{ sharedSource:{ entryId, pageId:page.id } } }
      });
      if (!created) throw new Error("Could not create shared journal.");
      if (!created.pages.size) {
        const [published] = await created.createEmbeddedDocuments("JournalEntryPage", [data]);
        if (!published) throw new Error("Could not create shared journal page.");
      }
      await applyOwnership(created, getOwnership(page));
      continue;
    }

    // Remove access first so a revoked reader never receives a later edit.
    const retained = Object.fromEntries(Object.entries(ownership).filter(([key, value]) =>
      key === "default" || copy.ownership[key] === value));
    await applyOwnership(copy, retained);
    const embedded = [...copy.pages];
    if (embedded.length > 1) {
      await applyOwnership(copy, { default:0 });
      continue;
    }
    if (embedded.length) {
      const published = embedded[0];
      const persisted = published.toObject();
      const changes = Object.fromEntries(Object.entries(data).filter(([key, value]) =>
        key === "flags" ? value[ID]?.layout !== persisted.flags?.[ID]?.layout : key === "text" ?
          value.content !== persisted.text?.content || value.format !== persisted.text?.format :
          JSON.stringify(value) !== JSON.stringify(persisted[key])));
      if (!layoutOf(data) && layoutOf(persisted)) changes[`flags.${ID}.-=layout`] = null;
      if (Object.keys(changes).length) await published.update(changes);
    } else {
      const [published] = await copy.createEmbeddedDocuments("JournalEntryPage", [data]);
      if (!published) throw new Error("Could not restore shared journal page.");
    }
    if (copy.name !== page.name) await copy.update({ name:page.name });
    await applyOwnership(copy, getOwnership(page));
  }
}

const layoutOf = data => data.flags?.[ID]?.layout;
