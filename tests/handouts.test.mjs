import assert from "node:assert/strict";
import test from "node:test";
import { handoutPage, selectedRecipients } from "../scripts/handouts.mjs";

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
  assert.match(page.text.content,/&lt;em&gt;literal&lt;\/em&gt;/);
  assert.match(page.text.content,/<section class="secret"><h2>privateNotes<\/h2><p>Só para o mestre\.<\/p>/);
  const place=handoutPage({layout:"place",name:"Academia",notes:"Biblioteca",image:"javascript:void(0)"}, key=>key, options);
  assert.match(place.text.content,/<h2>pointsOfInterest<\/h2>/);
  assert.doesNotMatch(place.text.content,/<img/);
});

test("showing a page only targets selected players who are still online", () => {
  const users=[{id:"a",active:true},{id:"b",active:false},{id:"gm",active:true,isGM:true},{id:"unselected",active:true}];
  assert.deepEqual(selectedRecipients(users,["a","b","a","gm","unknown"]),["a"]);
  assert.deepEqual(selectedRecipients(users,[]),[]);
});
