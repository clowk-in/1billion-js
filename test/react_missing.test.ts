import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { test } from "node:test"

import { createElement } from "react"

import { OneBillion } from "../src/index.ts"

// An app that did not install the optional package. This file is a process of its own, so no other test sees the hook.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@react-email/render") throw Object.assign(new Error("not found"), { code: "ERR_MODULE_NOT_FOUND" })

    return next(specifier, context)
  },
})

test("react without @react-email/render says what to install", async () => {
  const mail = new OneBillion("key", { fetch: () => assert.fail("nothing must be sent") })

  const { data, error } = await mail.emails.send({ from: "a@app.com", to: "b@x.com", subject: "s", react: createElement("p") })

  assert.equal(data, null)
  assert.match(String(error?.message), /install @react-email\/render/)
})
