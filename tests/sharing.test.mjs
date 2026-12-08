import assert from "node:assert/strict";
import test from "node:test";
import { buildIndex, resolveTarget } from "../scripts/index.mjs";
import { individualPages, retireSharedCopies } from "../scripts/sharing.mjs";

const FLAG = "arkhron-journal-manager";
class Documents extends Map {
  [Symbol.iterator]() { return this.values(); }
}

function setup() {
  const bonnie = {id:"bonnie"};
  const ita = {id:"ita"};
  const updates = [];
  const make = (id, name, ownership, flags) => ({
    id, name, ownership, flags, pages:new Documents(),
    testUserPermission(user) { return (this.ownership[user.id] ?? this.ownership.default) >= 2; },
    async update(changes, options) {
      assert.deepEqual(options, {diff:false, recursive:false});
      this.ownership = changes.ownership;
      updates.push(this.id);
    }
  });
  const entry = make("students", "Estudantes", {default:0});
  const iris = make("iris", "Íris Neves", {default:0, bonnie:2});
  const sister = make("secret", "Helena Prado", {default:0});
  entry.pages.set(iris.id, iris).set(sister.id, sister);
  const copy = make("old-copy", "Íris Neves", {default:0, bonnie:2}, {
    [FLAG]: {sharedSource:{entryId:entry.id, pageId:iris.id}}
  });
  const journals = new Documents([[entry.id, entry],[copy.id, copy]]);
  return { journals, entry, iris, copy, bonnie, ita, updates };
}

test("sharing only the page produces a shortcut to the original and never lists its hidden neighbors", () => {
  const { journals, entry, iris, copy, bonnie, ita } = setup();
  assert.deepEqual(individualPages(journals, bonnie), [{entry, page:iris}]);
  assert.deepEqual(individualPages(journals, ita), []);
  assert.deepEqual(buildIndex(journals, bonnie).map(row => row.key), ["students:iris"]);
  assert.equal(resolveTarget(journals, {entryId:copy.id}, bonnie), null);
  iris.ownership.bonnie = 0;
  assert.deepEqual(individualPages(journals, bonnie), []);
  assert.equal(resolveTarget(journals, {entryId:entry.id, pageId:iris.id}, bonnie), null);
});

test("retiring legacy copies removes access idempotently without touching the original", async () => {
  const { journals, entry, iris, copy, updates } = setup();
  const results = await retireSharedCopies(journals);
  assert.equal(results[0].status, "fulfilled");
  await retireSharedCopies(journals);
  assert.deepEqual(updates, [copy.id]);
  assert.deepEqual(copy.ownership, {default:0});
  assert.deepEqual(entry.ownership, {default:0});
  assert.deepEqual(iris.ownership, {default:0, bonnie:2});
  assert.equal(journals.size, 2);
});
