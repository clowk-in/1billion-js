import assert from "node:assert/strict"
import { test } from "node:test"

import { createElement } from "react"

import { OneBillion, OneBillionError } from "../src/index.ts"

const Welcome = ({ name }: { name: string }) => createElement("p", null, "Olá, ", createElement("b", null, name))

const Broken = () => {
  throw new Error("no name")
}

function recorder() {
  const bodies: Record<string, unknown>[] = []

  const fetcher = async (_url: string | URL | Request, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)))

    return new Response(JSON.stringify({ messages: [{ id: "m1", to: "ana@x.com", status: "accepted" }] }), { status: 202 })
  }

  return { bodies, mail: new OneBillion("key", { fetch: fetcher as typeof fetch }) }
}

const fields = { from: "a@app.com", to: "ana@x.com", subject: "Oi" }

test("emails.send renders react and sends it as html", async () => {
  const { bodies, mail } = recorder()

  const { error } = await mail.emails.send({ ...fields, text: "Olá, Ana", react: createElement(Welcome, { name: "Ana <3" }) })

  const body = bodies[0].body as { text: string; html: string }

  assert.equal(error, null)
  assert.equal(body.text, "Olá, Ana")
  assert.match(body.html, /^<!DOCTYPE html/)
  assert.match(body.html, /<b>Ana &lt;3<\/b>/)
  assert.equal("react" in bodies[0], false)
})

test("send renders react too", async () => {
  const { bodies, mail } = recorder()

  await mail.send({ ...fields, react: createElement(Welcome, { name: "Bia" }) })

  assert.match((bodies[0].body as { html: string }).html, /<b>Bia<\/b>/)
})

test("html and react together are refused, and nothing is sent", async () => {
  const { bodies, mail } = recorder()
  const params = { ...fields, html: "<p>Oi</p>", react: createElement(Welcome, { name: "Ana" }) }

  await assert.rejects(mail.send(params), (error) => error instanceof OneBillionError && error.refused)

  const { error } = await mail.emails.send(params)

  assert.equal(error?.name, "validation_error")
  assert.match(String(error?.message), /html or react/)
  assert.equal(bodies.length, 0)
})

test("a component that fails sends nothing", async () => {
  const { bodies, mail } = recorder()

  const { data, error } = await mail.emails.send({ ...fields, react: createElement(Broken) })

  assert.equal(data, null)
  assert.match(String(error?.message), /no name/)
  assert.equal(bodies.length, 0)
})
