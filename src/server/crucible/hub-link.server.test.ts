import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { beginHubLogin, finishHubLogin } from "./hub-auth.server"
import {
  createHubLink,
  finishHubLinkCallback,
  hubLinkOpenedInPopup,
} from "./hub-link.server"
import { oauthTokenAnswer } from "@/test/oauth"
import { startRequestScope } from "@/test/start-request"

const tokenResponse = {
  access_token: "access-1",
  refresh_token: "refresh-1",
  access_expires_at: "2026-10-06T23:00:00.000Z",
  refresh_expires_at: "2026-11-06T00:00:00.000Z",
  token_type: "Bearer",
  user_unique_id: "0000-0000-0000-000X",
}

function stubHubAuthEnv() {
  vi.stubEnv("NODE_ENV", "development")
  vi.stubEnv("HUB_DATA_SOURCE", "hub-auth")
  vi.stubEnv("CRUCIBLE_API_BASE_URL", "https://api.example.test")
  vi.stubEnv("HUB_AUTH_CLIENT_SECRET", "test-secret")
}

async function signIn(accessToken = "access-1") {
  const login = startRequestScope("http://127.0.0.1:3000/hub/auth/login")
  const location = await login.run(() => beginHubLogin("/hub/"))
  const transaction = login
    .setCookies()
    .find((value) => value.startsWith("crucible_hub_login="))!
    .split(";")[0]!
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json(
        oauthTokenAnswer({ ...tokenResponse, access_token: accessToken })
      )
    )
  )
  const callback = startRequestScope(
    "http://127.0.0.1:3000/hub/auth/callback",
    { headers: { cookie: transaction } }
  )
  await callback.run(() =>
    finishHubLogin(
      "code",
      new URL(location).searchParams.get("state")!,
      null,
      "https://api.example.test"
    )
  )
  return callback
    .setCookies()
    .find((value) => value.startsWith("crucible_hub_session="))!
    .split(";")[0]!
}

function inSession<T>(session: string | null, run: () => Promise<T>) {
  return startRequestScope("http://127.0.0.1:3000/hub/account", {
    headers: session ? { cookie: session } : {},
  }).run(run)
}

async function startLink(session: string) {
  return inSession(session, () => createHubLink("orcid"))
}

function answerLink(session: string, state: string) {
  return inSession(session, () =>
    finishHubLinkCallback({
      code: "link-code",
      error: null,
      iss: "https://api.example.test",
      state,
    })
  )
}

function stubApi(respond: (path: string, body: unknown) => Response) {
  const calls: { path: string; body: unknown; authorization: string }[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const path = new URL(String(input)).pathname
      const body: unknown = init?.body
        ? JSON.parse(String(init.body))
        : undefined
      calls.push({
        path,
        body,
        authorization: new Headers(init?.headers).get("Authorization") ?? "",
      })
      return respond(path, body)
    })
  )
  return calls
}

describe("linking another way to sign in", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2026-10-06T12:00:00.000Z"))
    stubHubAuthEnv()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it("starts a link with PKCE and the Hub's link callback", async () => {
    const session = await signIn()
    const link = await startLink(session)
    expect(link.callbackUri).toBe(
      "http://127.0.0.1:3000/hub/auth/link/callback"
    )
    expect(link.state).toMatch(/^[\w-]{43}$/)
    expect(link.challenge).toMatch(/^[\w-]{43}$/)
  })

  it("remembers whether the link was started in a popup", async () => {
    const session = await signIn()
    await startLink(session)
    await expect(inSession(session, hubLinkOpenedInPopup)).resolves.toBe(false)
    await inSession(session, () => createHubLink("orcid", true))
    await expect(inSession(session, hubLinkOpenedInPopup)).resolves.toBe(true)
  })

  it("confirms the code with the session token and forgets the link", async () => {
    const session = await signIn()
    const { state } = await startLink(session)
    const calls = stubApi(() => Response.json({ id: 2 }, { status: 201 }))
    await expect(answerLink(session, state)).resolves.toBe("linked")
    expect(calls).toHaveLength(1)
    expect(calls[0]?.path).toBe("/oauth/link/confirm")
    expect(calls[0]?.authorization).toMatch(/^Basic /)
    expect(calls[0]?.body).toMatchObject({
      code: "link-code",
      redirect_uri: "http://127.0.0.1:3000/hub/auth/link/callback",
      session_token: "access-1",
    })
    await expect(answerLink(session, state)).resolves.toBe("expired")
  })

  it("refuses a callback for another session", async () => {
    const owner = await signIn("access-1")
    const other = await signIn("access-2")
    const { state } = await startLink(owner)
    await expect(
      inSession(other, () =>
        finishHubLinkCallback({
          code: "link-code",
          error: null,
          iss: "https://api.example.test",
          state,
        })
      )
    ).resolves.toBe("expired")
    await expect(
      inSession(null, () =>
        finishHubLinkCallback({
          code: "link-code",
          error: null,
          iss: "https://api.example.test",
          state,
        })
      )
    ).resolves.toBe("signed-out")
  })

  it("refuses a callback whose state does not match", async () => {
    const session = await signIn()
    await startLink(session)
    await expect(
      inSession(session, () =>
        finishHubLinkCallback({
          code: "link-code",
          error: null,
          iss: "https://api.example.test",
          state: "wrong-state",
        })
      )
    ).resolves.toBe("failed")
  })

  it.each([["https://evil.example.test"], [null]])(
    "refuses and ends a link answered by issuer %s",
    async (iss) => {
      const session = await signIn()
      const { state } = await startLink(session)
      await expect(
        inSession(session, () =>
          finishHubLinkCallback({ code: "link-code", error: null, iss, state })
        )
      ).resolves.toBe("failed")
      await expect(
        inSession(session, () =>
          finishHubLinkCallback({
            code: "link-code",
            error: null,
            iss: "https://api.example.test",
            state,
          })
        )
      ).resolves.toBe("expired")
    }
  )

  it.each([
    ["access_denied", "cancelled"],
    ["provider_already_linked", "provider-already-linked"],
  ] as const)(
    "ends the link when the provider returns %s",
    async (error, outcome) => {
      const session = await signIn()
      const { state } = await startLink(session)
      await expect(
        inSession(session, () =>
          finishHubLinkCallback({
            code: null,
            error,
            iss: "https://api.example.test",
            state,
          })
        )
      ).resolves.toBe(outcome)
      await expect(
        inSession(session, () =>
          finishHubLinkCallback({
            code: "link-code",
            error: null,
            iss: "https://api.example.test",
            state,
          })
        )
      ).resolves.toBe("expired")
    }
  )

  it("expires a link after ten minutes", async () => {
    const session = await signIn()
    const { state } = await startLink(session)
    vi.setSystemTime(Date.now() + 10 * 60 * 1000 + 1)
    await expect(
      inSession(session, () =>
        finishHubLinkCallback({
          code: "link-code",
          error: null,
          iss: "https://api.example.test",
          state,
        })
      )
    ).resolves.toBe("expired")
  })

  it.each([
    [200, undefined, "verified"],
    [401, undefined, "expired"],
    [
      409,
      { detail: { code: "linked_to_another_account" } },
      "linked-to-another-account",
    ],
  ] as const)(
    "reports a confirmation answered %i as %s",
    async (status, body, outcome) => {
      const session = await signIn()
      const { state } = await startLink(session)
      stubApi(() =>
        body ? Response.json(body, { status }) : Response.json({}, { status })
      )
      await expect(answerLink(session, state)).resolves.toBe(outcome)
      const next = await startLink(session)
      expect(next.state).toBeTruthy()
    }
  )
})
