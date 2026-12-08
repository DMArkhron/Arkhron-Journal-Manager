import assert from "node:assert/strict";
import test from "node:test";
import { buildIndex } from "../scripts/index.mjs";
import { reconcileSharedJournal, sharedPageData } from "../scripts/sharing.mjs";

const FLAG = "arkhron-journal-manager";
class Documents extends Map {
  [Symbol.iterator]() { return this.values(); }
}

function setup() {
  const gm = {id:"gm", isGM:true};
  const bonnie = {id:"bonnie"};
  const ita = {id:"ita"};
  const users = [gm, bonnie, ita];
  const journals = new Documents();
  const log = [];
  const wrap = (data, inherited = () => 0) => {
    const state = structuredClone(data);
    return {
      ...state,
      toObject() { return structuredClone(state); },
      testUserPermission(user) {
        return (this.ownership?.[user.id] ?? this.ownership?.default ?? inherited(user)) >= 2;
      },
      async update(changes, options) {
        log.push([this.id, changes]);
        for (const [key,value] of Object.entries(changes)) {
          assert.equal(key.startsWith("ownership."), false, "Foundry rejects dotted writes to the ownership field");
          if (key === "ownership") {
            assert.deepEqual(options, { diff:false, recursive:false });
            assert.ok(Object.values(value).every(Number.isInteger));
          }
          this[key] = state[key] = value;
        }
      }
    };
  };
  const entry = wrap({id:"prof", name:"Professores", ownership:{default:0}});
  const profile = wrap({id:"ligia", type:"image", name:"Lígia", src:"worlds/art/ligia.webp", ownership:{default:0, bonnie:2}});
  const sibling = wrap({id:"secret", type:"image", name:"Helena", src:"worlds/art/helena.webp", ownership:{default:0}});
  entry.pages = new Documents([[profile.id,profile],[sibling.id,sibling]]);
  journals.set(entry.id,entry);

  const create = async ({pages, ...input}) => {
    const record = wrap({...input,id:"published-" + journals.size});
    const add = (page,i) => wrap({...page,id:"child-" + i}, user => record.ownership[user.id] ?? record.ownership.default);
    record.pages = new Documents(pages.map((page,i) => ["child-"+i,add(page,i)]));
    journals.set(record.id,record);
    log.push([record.id, "created", structuredClone(input.ownership)]);
    return record;
  };
  const run = () => reconcileSharedJournal({journals, users, create, observer:2, entryId:entry.id});
  return { journals, entry, profile, bonnie, ita, gm, log, run };
}

test("native sidebar lists only the published page for a recipient with no parent access", async () => {
  const {journals, entry, profile, bonnie, ita, gm, log, run} = setup();
  await run();
  const published = [...journals].find(journal => journal.id !== entry.id);
  assert.deepEqual(log[0], [published.id, "created", {default:0}]);
  assert.deepEqual(entry.ownership, {default:0});
  assert.deepEqual(published.ownership, {default:0, bonnie:2});
  assert.equal(published.pages.size, 1);
  assert.equal([...published.pages][0].src, profile.src);
  assert.deepEqual([...journals].filter(journal => journal.testUserPermission(bonnie)).map(journal => journal.name), ["Lígia"]);
  assert.deepEqual([...journals].filter(journal => journal.testUserPermission(ita)), []);
  assert.deepEqual(buildIndex(journals,bonnie).map(row => row.page || row.entry), ["Lígia","Lígia"]);
  assert.equal(buildIndex(journals,gm).some(row => row.entryId === published.id), false);
  await run();
  assert.equal(journals.size, 2);
  assert.equal(log.length, 2);
});

test("reconciliation mirrors edits, revokes a former reader before writing, and hides a deleted source", async () => {
  const {journals, entry, profile, log, run} = setup();
  await run();
  const published = [...journals][1];
  profile.ownership = {default:2, bonnie:0};
  await profile.update({ name:"Professora Lígia" });
  log.length = 0;
  await run();
  assert.deepEqual(log[0], [published.id, { ownership:{ default:0 } }]);
  assert.deepEqual(published.ownership, {default:0, ita:2});
  assert.equal(published.name, "Professora Lígia");
  assert.equal([...published.pages][0].name, "Professora Lígia");
  journals.delete(entry.id);
  await run();
  assert.deepEqual(published.ownership, {default:0});
});

test("publishing a text page copies its public HTML and layout without copying original data or private notes", () => {
  const source = { type:"text", name:"Lígia", text:{content:"<p>Visível</p><section class='secret'>Plano secreto</section>"},
    flags:{[FLAG]:{layout:"npc"}, other:{private:"notes"}}, ownership:{default:2}, category:"original" };
  const dom = { createElement() {
    const template = { innerHTML:"" };
    template.content = { querySelectorAll(selector) {
      assert.match(selector, /\.secret/);
      return [{remove() { template.innerHTML="<p>Visível</p>"; }}];
    } };
    return template;
  } };
  assert.deepEqual(sharedPageData({toObject:() => source}, dom), {
    name:"Lígia", type:"text", text:{format:1, content:"<p>Visível</p>"}, flags:{[FLAG]:{layout:"npc"}}
  });
});
