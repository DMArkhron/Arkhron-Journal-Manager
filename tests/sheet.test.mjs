import assert from "node:assert/strict";
import { test } from "node:test";
import { journalSheet } from "../scripts/sheet.mjs";

test("opening world entries and page targets uses the workspace and keeps native paths available", async () => {
  const calls = [];
  let enabled = true;
  class Native {
    constructor(document) { this.document = document; }
    async render() { calls.push("native"); return this; }
    goToPage(id) { calls.push(["nativePage", id]); }
  }
  const Sheet = journalSheet(Native, {
    isEnabled: () => enabled,
    isWorldEntry: entry => !entry.pack,
    open: async (entry, pageId) => { calls.push([entry.id, pageId]); return pageId !== "denied"; }
  });
  const world = new Sheet({ id: "handout" });
  assert.equal(await world.render({ force:true, pageId:"portrait" }), world);
  await world.render(true, {pageId:"video"});
  await world.goToPage("text");
  await world.render({ force:true, mode:"edit" });
  await world.render({ force:false });
  await world.render({ force:true, pageId:"denied" });
  await new Sheet({id:"compendium",pack:"demo"}).render({force:true});
  enabled = false;
  await world.render({force:true});
  assert.deepEqual(calls, [
    ["handout","portrait"], ["handout","video"], ["handout","text"],
    "native", "native", ["handout","denied"], "native", "native", "native"
  ]);
});
