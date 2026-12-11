import assert from "node:assert/strict";
import test from "node:test";
import { buildPositionChoices, formatOrdinal, normalizedSlotPosition } from "../../lib/cms/position.ts";

test("formatOrdinal produces readable ordinal labels", () => {
  assert.equal(formatOrdinal(1), "First");
  assert.equal(formatOrdinal(2), "Second");
  assert.equal(formatOrdinal(5), "Fifth");
  assert.equal(formatOrdinal(11), "Eleventh");
  assert.equal(formatOrdinal(13), "13th");
  assert.equal(formatOrdinal(21), "21st");
});

test("buildPositionChoices generates dynamic sequential slots without sentinel numbers", () => {
  const createFromFour = buildPositionChoices(4, "create");
  assert.equal(createFromFour.options.length, 5);
  assert.deepEqual(createFromFour.options.map((o) => o.label), ["First", "Second", "Third", "Fourth", "Fifth"]);
  assert.equal(createFromFour.defaultPosition, 50);

  const editFour = buildPositionChoices(4, "edit");
  assert.equal(editFour.options.length, 4);
  assert.equal(normalizedSlotPosition(0), 10);
  assert.equal(normalizedSlotPosition(3), 40);
});
