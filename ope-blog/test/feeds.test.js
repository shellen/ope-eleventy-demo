// ABOUTME: Tests the blog's feeds against the OPE v0.2 Feeds profile: Atom and JSON Feed carry the same Offers and markings.
// ABOUTME: Reads the built site (npm test builds it first), at its default address.

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SITE = "http://localhost:8080";
const atom = readFileSync(new URL("../_site/atom.xml", import.meta.url), "utf8");
const json = JSON.parse(readFileSync(new URL("../_site/feed.json", import.meta.url), "utf8"));
const home = readFileSync(new URL("../_site/index.html", import.meta.url), "utf8");

const [head, ...entries] = atom.split("<entry>");
const entry = (slug) => entries.find((each) => each.includes(`<id>${SITE}/posts/${slug}/</id>`));

describe("Atom feed", () => {
  it("declares the v0.2 namespace", () => {
    assert.match(head, /xmlns:ope="https:\/\/feedspec\.org\/ope\/ns\/0\.2"/);
  });

  it("carries the scope's Offers once, at feed level, each with its Terms", () => {
    const offers = head.match(/<ope:offer [^>]*>.*?<\/ope:offer>/g);
    assert.equal(offers.length, 2);
    for (const offer of offers) {
      assert.match(offer, new RegExp(`resource="${SITE}/posts/"`));
      assert.match(offer, new RegExp(`<ope:terms url="${SITE}/terms/"/>`));
    }
  });

  it("marks a gated post covered by the scope with ope:asset, and sends only its preview", () => {
    const post = entry("005-podcast-open-feeds");
    assert.match(post, new RegExp(`<ope:asset resource="${SITE}/posts/005-podcast-open-feeds/"/>`));
    assert.match(post, /<summary type="html">/);
    assert.doesNotMatch(post, /<content/);
  });

  it("gives a post with Offers of its own those Offers, naming its per-URL metadata", () => {
    const post = entry("004-building-for-readers");
    assert.doesNotMatch(post, /<ope:asset/);
    assert.match(post, new RegExp(`<ope:offer resource="${SITE}/posts/004-building-for-readers/" metadata="${SITE}/.well-known/oauth-protected-resource/posts/004-building-for-readers/" id="item-building-for-readers">`));
  });

  it("sends a free post whole, with no OPE marking", () => {
    const post = entry("001-why-feeds-matter");
    assert.doesNotMatch(post, /<ope:/);
    assert.match(post, /<content type="html">/);
  });
});

describe("JSON Feed", () => {
  it("gives every feed-level Offer its Terms", () => {
    for (const offer of json._ope.offers) assert.deepEqual(offer.terms, { url: `${SITE}/terms/` });
  });
});

describe("feed discovery", () => {
  it("points to both feeds by their own types", () => {
    assert.match(home, /<link rel="alternate" type="application\/feed\+json" href="\/feed\.json"/);
    assert.match(home, /<link rel="alternate" type="application\/atom\+xml" href="\/atom\.xml"/);
  });
});
