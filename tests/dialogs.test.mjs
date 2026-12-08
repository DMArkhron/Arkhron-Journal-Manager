import assert from "node:assert/strict";
import test from "node:test";
import { handoutDialog } from "../scripts/dialogs.mjs";
import { handoutPage } from "../scripts/handouts.mjs";

test("handout saves the live Foundry picker path even when FormData omits it or contains a stale path", async t => {
  t.mock.method(globalThis, "FormData", function (form) {
    return new Map(form.entries);
  });
  const submit = (input, staleImage) => {
    const Dialog = { wait(config) {
      // A FilePicker can update its visible input without updating the form entry.
      const entries = [["name", "Portrait"]];
      if (staleImage !== undefined) entries.push(["image", staleImage]);
      const form = { entries, reportValidity:() => true, querySelectorAll:selector => selector.startsWith("prose-mirror") ? [] : [{ input, getAttribute:() => "image" }] };
      return config.buttons[0].callback(null, { form });
    } };
    return handoutDialog(Dialog, key => key, null, [], {});
  };
  const image = "worlds/etmos/portraits/Nara Sato.webp";
  const selected = await submit({ value:image });
  assert.equal(selected.get("image"), image);
  assert.match(handoutPage(Object.fromEntries(selected), key => key, { base:"https://foundry.test/" }).text.content,
    /src="worlds\/etmos\/portraits\/Nara Sato\.webp"/);
  const replacement = "worlds/etmos/portraits/Anselmo.webp";
  assert.equal((await submit({ value:replacement }, image)).get("image"), replacement);
  assert.equal((await submit({ value:"" }, image)).get("image"), "");
});

test("the handout mounts editable Foundry editors and submits live formatting", async t => {
  const calls = [];
  const config = t.mock.method({ editor() {} }, "editor", (value, options) => {
    calls.push({ value, ...options });
    return '<prose-mirror name="' + options.target + '"></prose-mirror>';
  });
  t.mock.method(globalThis, "FormData", function () { return new Map(); });
  const previous = globalThis.foundry;
  globalThis.foundry = { applications:{ handlebars:{ editor:config } } };
  try {
    const active = { name:"description", value:"<p>Old</p>", isDirty:() => true,
      save() { this.value = "<p><strong>Edited</strong></p>"; } };
    const result = await handoutDialog({ wait(dialog) {
      assert.match(dialog.content, /<section class="ajm-writing-area ajm-description-field"/);
      return dialog.buttons[0].callback(null, { form:{
        reportValidity:() => true,
        querySelectorAll:selector => selector.startsWith("prose-mirror") ? [active] : []
      } });
    } }, key => key, null, [], {}, { fields:{ description:"<p>Old</p>" } });
    assert.deepEqual(calls[0], { value:"<p>Old</p>", target:"description", engine:"prosemirror",
      button:false, editable:true, collaborate:false });
    assert.equal(result.get("description"), "<p><strong>Edited</strong></p>");
  } finally {
    if (previous === undefined) delete globalThis.foundry;
    else globalThis.foundry = previous;
  }
});
