// Sign-in for the class's AI reviewer, which can't use Google sign-in: GET/POST /grader.
// The class key lives only in the GRADER_KEY environment variable. The right key signs the
// visitor in as one fixed test account with an ordinary user's rights (never an admin).
import crypto from "node:crypto";
import { readBody } from "./http.js";
import { logger } from "./log.js";

export const GRADER_SUB = "test:ai-grader"; // can't clash with Google, whose ids are all digits
const GRADER = { sub: GRADER_SUB, email: "ai-grader@example.com", name: "AI Grader", picture: "" };

// Test money, so repeated reviews never run out. It can't be refunded to a card.
const LOW_CENTS = 10000;
const FULL_CENTS = 20000;

const key = () => process.env.GRADER_KEY || "";
const digest = (s) => crypto.createHash("sha256").update(s).digest();
const keyMatches = (given) => crypto.timingSafeEqual(digest(given), digest(key()));

function page(error = "") {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>Reviewer sign-in - Beanstalk Storybook</title>
  <link rel="stylesheet" href="/app.css?v=4" />
</head>
<body>
  <header class="top"><a class="brand" href="/">Beanstalk Storybook</a></header>
  <main>
    <form class="sheet" method="post" action="/grader" style="max-width:420px;margin:40px auto">
      <h1>Reviewer sign-in</h1>
      <p><label for="key">Class key</label></p>
      <p><input id="key" name="key" type="password" autocomplete="off" required autofocus style="width:100%" /></p>
      ${error ? `<p class="error" role="alert">${error}</p>` : ""}
      <button class="primary">Sign in</button>
    </form>
  </main>
</body>
</html>`;
}

const show = (res, status, error) =>
  res.status(status).set("Content-Type", "text/html; charset=utf-8").set("Cache-Control", "no-store").send(page(error));

export function registerGrader(app, store, startSession) {
  app.get("/grader", (_req, res) => show(res, 200));

  app.post("/grader", async (req, res) => {
    if (!key()) return show(res, 503, "Reviewer sign-in isn't set up on this server yet.");
    const form = new URLSearchParams((await readBody(req, { limit: 4096 })).toString("utf8"));
    if (!keyMatches((form.get("key") || "").trim())) {
      logger.warn("grader sign-in rejected", { ip: req.ip });
      return show(res, 401, "That class key isn't right. You are not signed in.");
    }
    const user = await store.upsertUser(GRADER);
    if (user.balance_cents < LOW_CENTS) {
      await store.credit(user.id, FULL_CENTS - user.balance_cents, { kind: "test_credit", description: "Test credit for the AI Grader account" });
    }
    startSession(req, res, user);
    logger.info("grader signed in", { userId: user.id });
    await store.logEvent({ userId: user.id, type: "login", detail: { grader: true } }).catch(() => {});
    res.redirect("/", 303);
  });
}
