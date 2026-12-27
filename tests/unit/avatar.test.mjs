import test from "node:test";
import assert from "node:assert/strict";
import { isAvatar, AVATAR_MAX } from "../../js/lib/validate.js";

test("isAvatar: only small JPEG/PNG data URLs", () => {
  assert.equal(isAvatar("data:image/jpeg;base64,/9j/4AAQSkZJRg=="), true);
  assert.equal(isAvatar("data:image/png;base64,iVBORw0KGgo="), true);
  assert.equal(isAvatar("data:image/jpeg;base64," + "A".repeat(AVATAR_MAX)), false); // too big
  assert.equal(isAvatar("javascript:alert(1)"), false);
  assert.equal(isAvatar("https://example.com/a.jpg"), false);
  assert.equal(isAvatar("data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(isAvatar("data:text/html;base64,PGI+"), false);
  assert.equal(isAvatar('data:image/png;base64,AA"><script>'), false);
  assert.equal(isAvatar(""), false);
  assert.equal(isAvatar(null), false);
  assert.equal(isAvatar({}), false);
});
