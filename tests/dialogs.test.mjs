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
