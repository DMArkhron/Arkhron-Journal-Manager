import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIndex, groupLibrary, plainText, search, resolveTarget, normalizeWorkspace, filterRows } from "../scripts/index.mjs";

const reader = { isGM: false };
const gm = { isGM: true };
const access = allowed => (_user, level) => allowed && level === "OBSERVER";
function fixture() {
  const page = (id, name, content, allowed) => ({ id, name, type:"text", text:{content}, testUserPermission:access(allowed) });
  const pages = new Map([
    ["open", page("open", "Cartão", "O mapa mostra a Cripta.", true)],
    ["secret", page("secret", "Segredo do vilão", "Cripta. Bilhete privado.", false)]
  ]);
  const entry = { id:"journal", name:"Aventura", folder:{name:"Campanha"}, pages:{ get:id=>pages.get(id), [Symbol.iterator]:()=>pages.values() }, testUserPermission:access(true) };
  return { entry, pages, entries: { get:id=>id==="journal"?entry:undefined, [Symbol.iterator]:function*(){yield entry;} } };
}

test("a shared journal does not expose the name or body of a restricted page", () => {
  const { entries } = fixture();
  const index = buildIndex(entries, reader, value=>value);
  assert.deepEqual(search(index, "cripta").map(row=>row.pageId), ["open"]);
  assert.equal(search(index, "vilão").length, 0);
  assert.equal(search(index, "privado").length, 0);
  assert.equal(search(buildIndex(entries, gm, value=>value), "cripta").length, 2);
});

test("accent-insensitive search combines title, folder and text and returns an excerpt", () => {
  const rows = buildIndex(fixture().entries, reader, value=>value);
  const [hit] = search(rows, "cartao campanha cripta");
  assert.equal(hit.page, "Cartão");
  assert.match(hit.snippet, /Cripta/);
});

test("permission changes invalidate targets opened by saved tabs or bookmarks", () => {
  const { entries, pages, entry } = fixture();
  const target = {entryId:"journal",pageId:"open"};
  assert.equal(resolveTarget(entries, target, reader).page.id, "open");
  pages.get("open").testUserPermission = access(false);
  assert.equal(resolveTarget(entries, target, reader), null);
  pages.get("open").testUserPermission = access(true);
  entry.testUserPermission = access(false);
  assert.equal(resolveTarget(entries, target, reader).page.id, "open");
  assert.equal(resolveTarget(entries, {entryId:"journal"}, reader), null);
});

test("workspace restoration deduplicates saved targets and chooses a valid active key", () => {
  const state = normalizeWorkspace({tabs:["a","b","a"], active:"missing", favorites:["b","b"], recent:["a",4]});
  assert.deepEqual(state, {tabs:["a","b"], active:"b", favorites:["b"], recent:["a"]});
});

test("folder and page type restrict search and saved entries without including restricted pages", () => {
  const { entries, entry, pages } = fixture();
  entry.folder.id = "story";
  pages.set("picture", { id:"picture", name:"Cripta ilustrada", type:"image", testUserPermission:access(true) });
  pages.set("otherPicture", { id:"otherPicture", name:"Cripta privada", type:"image", testUserPermission:access(false) });
  const rows = buildIndex(entries, reader, value=>value);
  const filtered = filterRows(rows, {type:"image",folder:"story"}, ["journal:"]);
  assert.deepEqual(search(filtered, "cripta").map(row=>row.pageId), ["picture"]);
  assert.equal(filterRows(rows,{type:"image",folder:""}).length, 0);
});

test("player text policy removes secret sections before reading text and omits unresolved UUID links", () => {
  const selectors = [];
  const content = {
    querySelectorAll(value) { selectors.push(value); return []; },
    get textContent() { assert.match(selectors[0], /\.secret/); return "Mapa @UUID[JournalEntry.secret]{Título} aberto"; }
  };
  assert.equal(plainText("<section>fixture</section>", false, {createElement:()=>({content})}), "Mapa aberto");
});

test("a page released individually is listed without its hidden journal or siblings", () => {
  const { entries, entry } = fixture();
  entry.testUserPermission = access(false);
  const index = buildIndex(entries, reader, text => text);
  assert.equal(index.length, 1);
  assert.equal(index[0].page, "Cartão");
  assert.equal(index[0].standalone, true);
  assert.equal(index[0].entry, "");
  assert.equal(search(index, "vilão").length, 0);
});

test("library groups readable pages by journal and groups individually visible pages under their original journal", () => {
  const { entry } = fixture();
  const cleanPages = new Map();
  const native = { id:"calendar", name:"Gregorian", pages:cleanPages, folder:{id:"dates",name:"Calendars"}, testUserPermission:access(true) };
  entry.folder = {id:"private", name:"Private campaign notes"};
  entry.testUserPermission = access(false);
  const rows = buildIndex([entry, native], reader, text => text);
  const groups = groupLibrary(rows, {unfiled:"Unfiled",shared:"Shared pages",activeEntry:entry.id});
  assert.deepEqual(groups.map(group => group.title), ["Calendars","Unfiled"]);
  assert.equal(groups.at(-1).journals[0].title,"Aventura");
  assert.deepEqual(groups.at(-1).journals[0].pages.map(row => row.page), ["Cartão"]);
  assert.equal(groups.at(-1).journals[0].entry, undefined);
  assert.equal(groups[0].journals[0].entry.nameIndex.trim(), "gregorian");
  assert.doesNotMatch(JSON.stringify(groups), /Private campaign notes|Segredo/);
});
