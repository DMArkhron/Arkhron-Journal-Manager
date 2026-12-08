import assert from "node:assert/strict";
import test from "node:test";

test("an image always uses the native viewer, with or without persistent page access", async () => {
  const worldModule = {};
  const hooks = new Map();
  const events = [];
  const player = { id:"bonnie", name:"Bonnie", active:true };
  const another = { id:"ita", name:"Ita", active:true };
  const users = [player, another];
  users.activeGM = { id:"another-gm" };
  const Journal = {
    show() { assert.fail("An image should use ImagePopout instead of the journal show action"); }
  };
  const entry = { id:"npc", pages:new Map() };
  const page = {
    id:"icaro", uuid:"JournalEntry.npc.JournalEntryPage.icaro", name:"Ícaro dos Santos",
    type:"image", src:"worlds/etmos/Icaro.webp", parent:entry, ownership:{default:-1, ita:0},
    testUserPermission(user) { return this.ownership[user.id] >= 2; },
    async update(changes, options) {
      assert.deepEqual(changes, {ownership:{default:-1, ita:0, bonnie:2}});
      assert.deepEqual(options, {diff:false, recursive:false});
      this.ownership = changes.ownership;
      events.push("grant");
    }
  };
  entry.pages.set(page.id, page);
  let grant = true;
  const DialogV2 = {
    wait({ content }) {
      assert.doesNotMatch(content, /name="image"|name="force"/);
      assert.match(content, /name="grant"/);
      const response = new FormData();
      response.append("users", player.id);
      if (grant) response.append("grant", "on");
      return response;
    }
  };
  const globals = {
    Hooks:{once:(name, cb) => hooks.set(name, cb), on() {}},
    CONST:{DOCUMENT_OWNERSHIP_LEVELS:{OBSERVER:2}},
    document:{baseURI:"https://foundry.test/table/game"},
    ui:{notifications:{warn:message => assert.fail(message)}},
    game:{user:{id:"gm", isGM:true}, world:{id:"test"}, users, journal:new Map([[entry.id, entry]]),
      settings:{get:(_module, key) => key === "language" ? "pt-BR" : undefined}, modules:{get:() => worldModule}},
    foundry:{utils:{getRoute:path => "/table/" + path}, documents:{collections:{Journal}}, applications:{
      api:{ApplicationV2:class {render() {return this;}}, HandlebarsApplicationMixin:Base => Base, DialogV2},
      sheets:{journal:{JournalEntrySheet:class {}}},
      apps:{ImagePopout:class {
        shareImage(options) { events.push(options); }
      }}
    }}
  };
  const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis,key)]));
  try {
    for (const [key,value] of Object.entries(globals)) Object.defineProperty(globalThis,key,{value, configurable:true});
    await import("../scripts/main.mjs");
    hooks.get("ready")();
    const workspace = worldModule.api.openWorkspace();
    await workspace.showPage("npc:icaro");
    grant = false;
    await workspace.showPage("npc:icaro");
    const image = {image:"/table/worlds/etmos/Icaro.webp", title:page.name, uuid:page.uuid, users:["bonnie"]};
    assert.deepEqual(events, ["grant",image,image]);
  } finally {
    for (const [key,descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  }
});
