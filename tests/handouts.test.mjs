import assert from "node:assert/strict";
import test from "node:test";
import { createJournalHandout, pageObserverOwnership, transferJournalPage, handoutPage, selectedRecipients } from "../scripts/handouts.mjs";

const options = { base:"https://example.test/game", route:path=>"/"+path };
test("NPC and location templates use native text pages and keep image, prose and secret notes together", () => {
  const page = handoutPage({
    layout:"npc", name:"Anselmo", image:"worlds/brasilis/anselmo.webp", subtitle:"Reitor",
    description:"Trecho <em>literal</em>\nSegundo parágrafo", notes:"Fala com calma.", secret:"Só para o mestre."
  }, key=>key, options);
  assert.equal(page.type,"text");
  assert.equal(page.text.format,1);
  assert.equal(page.flags["arkhron-journal-manager"].layout,"npc");
  assert.match(page.text.content,/src="worlds\/brasilis\/anselmo\.webp"/);
  assert.match(page.text.content,/<section class="ajm-profile-description"><h2>description<\/h2>/);
  assert.match(page.text.content,/&lt;em&gt;literal&lt;\/em&gt;/);
  assert.match(page.text.content,/<section class="secret"><h2>privateNotes<\/h2><p>Só para o mestre\.<\/p>/);
  const place=handoutPage({layout:"place",name:"Academia",notes:"Biblioteca",image:"javascript:void(0)"}, key=>key, options);
  assert.match(place.text.content,/<h2>pointsOfInterest<\/h2>/);
  assert.doesNotMatch(place.text.content,/<img/);
});

test("creating a handout repairs a missing embedded page without duplicating an existing one", async () => {
  const schema = handoutPage({ layout:"handout", name:"Carta" }, key=>key, options);
  const page = { id:"page" };
  let repairs = 0;
  const entry = {
    pages:{ contents:[] },
    async createEmbeddedDocuments(type, data) {
      assert.equal(type, "JournalEntryPage");
      assert.deepEqual(data, [schema]);
      repairs++;
      this.pages.contents.push(page);
      return [page];
    }
  };
  const Journal = {
    async create(data) {
      assert.deepEqual(data, { name:"Carta", folder:"folder", ownership:{default:0}, pages:[schema] });
      return entry;
    }
  };
  assert.deepEqual(await createJournalHandout(Journal, schema, "folder"), { entry, page });
  assert.deepEqual(await createJournalHandout(Journal, schema, "folder"), { entry, page });
  assert.equal(repairs, 1);
});

test("showing a page only targets selected players who are still online", () => {
  const users=[{id:"a",active:true},{id:"b",active:false},{id:"gm",active:true,isGM:true},{id:"unselected",active:true}];
  assert.deepEqual(selectedRecipients(users,["a","b","a","gm","unknown"]),["a"]);
  assert.deepEqual(selectedRecipients(users,[]),[]);
});

test("native formats keep their document type and treasure keeps its value", () => {
  const image = handoutPage({ name:"Photo", layout:"image", image:"worlds/test/pic.webp", caption:"River" }, key=>key, options);
  assert.deepEqual(image, { name:"Photo", type:"image", src:"worlds/test/pic.webp", image:{ caption:"River" } });
  for (const type of ["video", "pdf"]) {
    const src = "worlds/test/media." + (type === "video" ? "webm" : "pdf");
    assert.deepEqual(handoutPage({ name:"Media", layout:type, [type]:src }, key=>key, options), { name:"Media", type, src });
  }
  assert.deepEqual(handoutPage({ name:"Letter", layout:"text", description:"Greetings" }, key=>key, options),
    { name:"Letter", type:"text", text:{ format:1, content:"<p>Greetings</p>" } });
  const treasure = handoutPage({ name:"Crown", layout:"treasure", subtitle:"200 gp", notes:"Engraved" }, key=>key, options);
  assert.equal(treasure.flags["arkhron-journal-manager"].layout, "treasure");
  assert.match(treasure.text.content, /200 gp/);
});

test("Foundry editor HTML retains formatting and the GM secret wrapper", () => {
  const page = handoutPage({ name:"NPC", layout:"npc", rich:true,
    description:"<p><strong>Bold</strong></p>", notes:"<ul><li>Detail</li></ul>", secret:"<p>Private</p>"
  }, key=>key, options);
  assert.match(page.text.content, /<strong>Bold<\/strong>/);
  assert.match(page.text.content, /<ul><li>Detail<\/li><\/ul>/);
  assert.match(page.text.content, /<section class="secret"><h2>privateNotes<\/h2><p>Private<\/p>/);
});

test("moving a page preserves its data and keeps the source if deletion fails", async () => {
  const page = { id:"nara", toObject:() => ({ _id:"nara", category:"source-category",
    name:"Nara Sato", type:"text", text:{ content:"<p>Details</p>" }, ownership:{default:0}, flags:{test:{enabled:true}} }) };
  const pages = new Map([[page.id, page]]);
  const source = { pages, async deleteEmbeddedDocuments(type, [id]) {
    assert.equal(type, "JournalEntryPage");
    pages.delete(id);
  } };
  const created = { id:"new-nara" };
  let rolledBack = false;
  const destination = { pages:[{sort:200000}], async createEmbeddedDocuments(type, [data]) {
    assert.equal(type, "JournalEntryPage");
    assert.deepEqual(data, { name:"Nara Sato", type:"text", text:{content:"<p>Details</p>"},
      ownership:{default:0}, flags:{test:{enabled:true}}, sort:300000 });
    return [created];
  }, async deleteEmbeddedDocuments(type, [id]) {
    assert.equal(type, "JournalEntryPage");
    assert.equal(id, created.id);
    rolledBack = true;
  } };
  assert.equal(await transferJournalPage(source, page, destination), created);
  assert.equal(pages.has(page.id), false);
  pages.set(page.id, page);
  source.deleteEmbeddedDocuments = async () => { throw new Error("Denied"); };
  await assert.rejects(transferJournalPage(source, page, destination), /Denied/);
  assert.equal(pages.has(page.id), true);
  assert.equal(rolledBack, true);
});

test("granting enduring access updates only the selected players on the page", () => {
  const users = [{ id:"chosen" }, { id:"existing" }, { id:"other" }, { id:"gm", isGM:true }];
  const page = { ownership:{ default:-1, existing:3, other:0 }, testUserPermission:user => user.id === "existing" };
  assert.deepEqual(pageObserverOwnership(page, users, ["chosen", "existing", "gm"], 2), { default:-1, existing:3, other:0, chosen:2 });
});
