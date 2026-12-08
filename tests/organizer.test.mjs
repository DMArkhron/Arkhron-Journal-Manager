import assert from "node:assert/strict";
import test from "node:test";
import { folderPath, pageOrderUpdates } from "../scripts/organizer.mjs";
import { moveFolderDialog, movePageDialog } from "../scripts/dialogs.mjs";

test("a page can go to the top, to the bottom, and back without moving its neighbors out of order", () => {
  const pages = ["a","b","c","d"].map((id, i) => ({ id, sort:(i+1)*100000 }));
  const apply = (source, target, before) => {
    for (const row of pageOrderUpdates(pages, source, target, before)) pages.find(page => page.id === row._id).sort = row.sort;
    return [...pages].sort((a, b) => a.sort - b.sort).map(page => page.id).join("");
  };
  assert.equal(apply("d", "a", true), "dabc");
  assert.equal(apply("d", "c", false), "abcd");
  assert.equal(apply("b", "a", true), "bacd");
  assert.equal(apply("b", "a", false), "abcd");
  assert.deepEqual(pageOrderUpdates(pages, "b", "a", false), []);
  assert.deepEqual(pageOrderUpdates(pages, "missing", "a", false), []);
});

test("transfer dialogs show nested journal folders, the selected journal, and empty destination folders", () => {
  const root = { id:"campaign", name:"Campanha" };
  const folder = { id:"archive", name:"Arquivo & fichas", folder:root };
  const Dialog = { wait:config => config.content };
  const t = key => key;
  assert.equal(folderPath(folder), "Campanha / Arquivo & fichas");
  const entries = movePageDialog(Dialog, t, {name:"Nara"}, [{ id:"faculty", name:"Professores", folder }], "faculty");
  assert.match(entries, /<optgroup label="Campanha \/ Arquivo &amp; fichas">/);
  assert.match(entries, /value="faculty" selected/);
  const intoFolder = moveFolderDialog(Dialog, t, {name:"Nara"}, [root,folder], true);
  assert.match(intoFolder, /name="name" required maxlength="120" value="Nara"/);
  assert.match(intoFolder, /value="archive"/);
  assert.match(intoFolder, /moveNotice/);
});
