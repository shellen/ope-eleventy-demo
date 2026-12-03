# OPE and atproto spaces

A single page, with no build step and no dependencies, showing how a publisher on the AT Protocol could keep subscriber-only posts in an **atproto space**, with an **OPE License Server** deciding who may read them. The decision comes from the same subscription that unlocks the publisher's site and every OPE app.

Open `index.html` in a browser, or see it on the demo blog at `/atproto/`. The space app (`space-app/index.html`, with `space-app.mjs`) is on the blog at `/space-app/`.

## What it shows

- **The idea:** a space under atproto's `managedspace` policy hands each "may this account read?" decision to a managing app. The License Server is that app, and answers from the reader's OPE subscription.
- **A live address builder:** type a publisher's handle. The page resolves their DID (Bluesky's public API) and shows:
  - the space address: `at:space/<publisher DID>/<type>/<key>`;
  - a sample record address in the space;
  - the space's policy, naming the License Server as managing app;
  - the License Server's matching `OPE_MANAGED_SPACES` setting.

  It also checks that the License Server's `did:web` document resolves.
- **The flow, step by step,** and what's working versus not yet.

The License Server side is a working prototype: `ope-license-server/atproto.js` (the managing app) and `ope-license-server/atproto-oauth.js` (account linking). Unit tests are in `ope-license-server/test/`, and the end-to-end test is in `ope-license-server/integration/`.

## Status

atproto spaces (proposal 0016) have been in public beta since December 1, 2026, built into the reference PDS and enabled across Bluesky's hosts and many others.

**Works:**
- **Account linking by signing in.** On the License Server's account page, a subscriber signs in with their atproto account (atproto OAuth, scope `atproto`: identity only). The License Server keeps the DID, after checking that the server vouching for it is the one the DID's own PDS names, and throws the tokens away. It works on the live demo with a real Bluesky account (first linked November 12, 2026).
- **The managing app.** The License Server answers a space's access checks, with signatures checked against the space owner's DID key. It answers `checkAccess`, the beta's name, accepting space addresses in the beta's and the alpha's forms, and still answers `checkUserAccess`, the November 5 alpha's name.
- **The whole path, tested against Bluesky's reference PDS with spaces (0.6.1, the beta)** run locally (`npm run test:spaces` in `ope-license-server`):
  1. The subscriber links their account through the PDS's real sign-in page.
  2. The publisher creates the space and writes posts into it.
  3. An app gets a space credential for the subscriber.
  4. The app reads the posts, signing each request with the credential's key (RFC 9421).

  Unsubscribed, cancelled, and unlinked readers are refused, and so is a request signed with the wrong key.
- **A multi-user app that checks each user** ([`atproto-example/space-app.mjs`](./space-app.mjs), tested in `ope-license-server/integration/space-app.test.js`). Under the proposal, a space credential admits an *app*, not each reader. So the app syncs the space once, using one subscriber's session, and then checks each of its users separately. It shows a user the posts only while it holds a License Token for that user covering the space's Asset, and refreshes the token to re-check. Against the beta PDS, with the real License Server:
  - a subscriber sees the posts;
  - another user of the same app, with no subscription, doesn't, though the app holds the posts;
  - a user who subscribes from the app sees them without ever linking an atproto account;
  - when a subscriber cancels, their view locks at the next check, and the app can no longer sync with their session.

  The app needs no dependencies: fetch and WebCrypto, including the RFC 9421 request signatures, which Bluesky's PDS accepts.
- **The space app, open on the blog** at [`/space-app/`](https://ope-demo.jason-e0e.workers.dev/space-app/). It is one page playing the app's server and its users (Ada, Bobby, Carol, or any you add):
  - connect each user's subscription at the License Server;
  - sync once for one subscriber;
  - switch users to see who the app shows the posts to.

  On the hosted blog the space is a labeled stand-in: no atproto space can run there, so the app syncs the blog's subscriber-only posts with one subscriber's License Token. Each user's view is still checked with their own token. Locally, `npm run space-app` in `../ope-license-server/integration` serves the same page against a real space on Bluesky's reference PDS. There, syncing is refused until the chosen user subscribes, because the License Server, as managing app, says no.

**Doesn't yet:**
- **A hosted space.** Not yet tried; since the beta, hosted PDSes support spaces.
- **Live access.** The live License Server manages no space until `OPE_MANAGED_SPACES` is set.
- **A real space on the hosted blog.** The live space app syncs a stand-in; only local runs sync a real space.
- **Which Asset a space stands for is configuration**, given to both the License Server and the app.
- **Early cancellation.** Only the space's authority (the publisher's PDS) can revoke a credential before it expires. So a cancellation stops new credentials at once, and a credential already issued lasts its lifetime: 10 minutes by default.
- **A stable API.** The beta aims to stay backward compatible, but it is a beta.

How an app reads a managed space, as the test does it:

```js
import { P256Keypair } from "@atproto/crypto";
import { createSpaceSigHeaders } from "@atproto/space";

// 1. A delegation token from the reader's own PDS (signed in as the reader).
const { token } = await xrpc(readerPds, "com.atproto.space.getDelegationToken", { space });
// 2. A space credential from the space's host, bound to a key the app holds.
//    The host asks the License Server first.
const key = await P256Keypair.create();
const { credential } = await xrpc(spaceHost, "com.atproto.space.authorizeSpaceSync",
  { space, credentialKey: key.did(), delegationToken: token });
// 3. Read, signing each request with that key.
const { headers } = await createSpaceSigHeaders({
  keypair: key,
  authorization: `Atproto-Space-Credential ${credential}`,
  audience: publisherDid,           // the repo being read
});
await xrpc(spaceHost, "com.atproto.space.listRecords", { space, repo: publisherDid, collection }, headers);
```

The previous version of this page (OPE v0.1: a Bluesky `did:plc` as the publisher's identity, plus Constellation engagement counts) is on the `v0.1` branch.

## Sources

- [atproto permissioned data proposal (0016)](https://github.com/bluesky-social/proposals/tree/main/0016-permissioned-data)
- [Spaces public beta announcement](https://atproto.com/blog/the-spaces-public-beta-is-now-live)
- [OPE v0.2](https://feedspec.org/ope/spec/0.2/), Profile E
