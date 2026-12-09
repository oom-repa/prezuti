import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanRef, demandText, issueBody, issueTitle, parseFeedbackInput } from "../lib/feedback.ts";

test("palec po rezervaci projde jedním klikem bez textu", () => {
  const input = parseFeedbackInput({ kind: "rating", topic: "after_booking", rating: 1 });
  assert.ok(input);
  const record = { ...input, user_email: "demo@prezuti-demo.cz", role: "řidič (demo účet)" };
  assert.equal(issueTitle(record), "[Hodnocení] 👍 Po rezervaci: rychlejší než volat do servisu?");
  assert.match(issueBody(record), /\| Role \| řidič \(demo účet\) \|/);
});

test("zpráva z panelu: titulek z první řádky, nepřihlášený účet", () => {
  const input = parseFeedbackInput({ kind: "bug", message: "Nejde rezervovat\nPodrobnosti…", author: " Jan " });
  assert.ok(input);
  assert.equal(input.author, "Jan");
  assert.equal(issueTitle(input), "[Chyba] Nejde rezervovat");
  assert.match(issueBody(input), /\| Účet \| nepřihlášený \|/);
});

test("neplatné vstupy neprojdou", () => {
  assert.equal(parseFeedbackInput({ kind: "spam", message: "x" }), null);
  assert.equal(parseFeedbackInput({ kind: "rating", rating: 5 }), null);
  assert.equal(parseFeedbackInput({ kind: "idea", message: "   " }), null);
  assert.equal(parseFeedbackInput({ kind: "demand", message: "x" }), null);
  assert.equal(parseFeedbackInput(null), null);
});

test("neznámé místo se zahodí", () => {
  assert.equal(parseFeedbackInput({ kind: "idea", topic: "jinde", message: "x" })?.topic, null);
});

test("?od= se očistí", () => {
  assert.equal(cleanRef(" Jan Novák "), "Jan Novák");
  assert.equal(cleanRef("<script>"), "script");
  assert.equal(cleanRef(""), null);
});

test("text poptávky", () => {
  const text = demandText({ place: "Brno", when: "příští týden", mode: "mobile", vehicle: "suv", note: "do práce" });
  assert.match(text, /\*\*Kde:\*\* Brno/);
  assert.match(text, /mobilní, vůz suv/);
  assert.match(text, /do práce/);
});
