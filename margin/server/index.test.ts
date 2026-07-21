import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.OPENAI_API_KEY = "";

const { app } = await import("./index.js");
const ternusDocument = await readFile(new URL("../examples/apples-next-ceo-is-a-hardware-engineer.md", import.meta.url), "utf8");

async function withServer(run: (origin: string) => Promise<void>) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

async function post(origin: string, pathname: string, body: unknown) {
  return fetch(`${origin}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("production health endpoint reports credential-free demo mode", async () => {
  await withServer(async (origin) => {
    const response = await fetch(`${origin}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, configured: false, providerAvailable: false });
  });
});

test("observation endpoint validates input and preserves the demo path", async () => {
  await withServer(async (origin) => {
    const invalid = await post(origin, "/api/observe", {});
    assert.equal(invalid.status, 400);

    const response = await post(origin, "/api/observe", {
      action: "challenge",
      document: "A complete draft with a claim that deserves a precise editorial challenge.",
      selection: "a claim",
      context: [],
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as { mode: string; result: { finding: string } };
    assert.equal(payload.mode, "demo");
    assert.match(payload.result.finding, /Extractive/);
  });
});

test("research endpoint offers a deterministic judge demo without an API key", async () => {
  await withServer(async (origin) => {
    const response = await post(origin, "/api/research", {
      directive: "Compare Apple annual net sales and services revenue.",
      document: "A draft about Apple revenue and its installed base.",
      context: [],
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as { mode: string; result: { rows: unknown[]; sources: unknown[] } };
    assert.equal(payload.mode, "demo");
    assert.ok(payload.result.rows.length > 0);
    assert.ok(payload.result.sources.length > 0);
    assert.equal(response.headers.get("ratelimit-limit"), "12");
  });
});

test("credential-free mode clearly rejects unsupported live research", async () => {
  await withServer(async (origin) => {
    const response = await post(origin, "/api/research", {
      directive: "Compare municipal bond yields.",
      document: "A draft about municipal finance.",
      context: [],
    });
    assert.equal(response.status, 503);
    const payload = await response.json() as { error: string };
    assert.match(payload.error, /OPENAI_API_KEY/);
  });
});

test("an in-draft citation task returns a reviewable anchored edit", async () => {
  await withServer(async (origin) => {
    const target = "Licklider found that much of his time was spent preparing to think.";
    const response = await post(origin, "/api/editorial-task", {
      directive: "for this paragraph, add a citation to the source of the Licklider quote",
      target,
      document: `# Inspiration\n\n${target}`,
      context: [],
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as {
      mode: string;
      result: { kind: string; before: string; after: string; sources: Array<{ url: string }> };
    };
    assert.equal(payload.mode, "demo");
    assert.equal(payload.result.kind, "edit");
    assert.equal(payload.result.before, target);
    assert.match(payload.result.after, /\[[^\]]+\]\(https:\/\//);
    assert.equal(payload.result.sources.length, 1);
  });
});

test("credential-free tasks never attach the Licklider demo source to unrelated writing", async () => {
  await withServer(async (origin) => {
    const response = await post(origin, "/api/editorial-task", {
      directive: "add a citation for this claim",
      target: "Municipal bond yields fell last quarter.",
      document: "# Local finance\n\nMunicipal bond yields fell last quarter.",
      context: [],
    });
    assert.equal(response.status, 503);
    const payload = await response.json() as { error: string };
    assert.match(payload.error, /OPENAI_API_KEY/);
  });
});

test("computed judge fixtures answer the Ternus widget directive", async () => {
  await withServer(async (origin) => {
    const response = await post(origin, "/api/compute", {
      format: "widget",
      directive: "Build an interactive scenario for Apple’s installed base and monthly services revenue per active device.",
      document: "Apple’s installed base supports useful services while products remain central to the relationship.",
      context: [],
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as { mode: string; result: { title: string; inputs: Array<{ label: string }>; outputUnit: string } };
    assert.equal(payload.mode, "demo");
    assert.equal(payload.result.title, "Installed base and services revenue");
    assert.deepEqual(payload.result.inputs.map((input) => input.label), [
      "Active devices",
      "Monthly services revenue per active device",
    ]);
    assert.equal(payload.result.outputUnit, "USD billions");
  });
});

test("the Ternus image directive retains a labeled deterministic fallback", async () => {
  await withServer(async (origin) => {
    const response = await post(origin, "/api/compute", {
      format: "image",
      directive: "Create a restrained exploded-layer editorial illustration with no logos or labels.",
      document: "John Ternus has worked where hardware, silicon, software, and enclosure decisions collide.",
      context: [],
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as { mode: string; result: { title: string; imageUrl: string } };
    assert.equal(payload.mode, "demo");
    assert.equal(payload.result.title, "One integrated object");
    assert.match(payload.result.imageUrl, /^data:image\/svg\+xml;base64,/);
  });
});

test("document review exposes an anchored argument spine", async () => {
  await withServer(async (origin) => {
    const response = await post(origin, "/api/document-review", {
      document: ternusDocument,
      context: [],
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as {
      mode: string;
      result: { argumentSpine: { reading: string; claims: Array<{ excerpt: string; relationship: string | null }> } };
    };
    assert.equal(payload.mode, "demo");
    assert.match(payload.result.argumentSpine.reading, /succession choice/i);
    assert.equal(payload.result.argumentSpine.claims.length, 5);
    assert.equal(payload.result.argumentSpine.claims[0].relationship, null);
    assert.ok(payload.result.argumentSpine.claims.every((claim) => ternusDocument.includes(claim.excerpt)));
  });
});

test("writer corrections shape the document-level revision plan", async () => {
  await withServer(async (origin) => {
    const reviewResponse = await post(origin, "/api/document-review", { document: ternusDocument, context: [] });
    const review = (await reviewResponse.json() as { result: { brief: unknown; argumentSpine: { claims: Array<{ id: string; text: string }> } } }).result;
    const claim = review.argumentSpine.claims[2];
    const response = await post(origin, "/api/revision-proposals", {
      document: ternusDocument,
      brief: review.brief,
      argumentSpine: review.argumentSpine,
      argumentCorrections: [{ claimId: claim.id, original: claim.text, revised: "Products and services reinforce one another, but the relationship still begins with a product worth buying." }],
      context: [],
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as { mode: string; result: { proposals: Array<{ id: string; rationale: string }> } };
    assert.equal(payload.mode, "demo");
    assert.equal(payload.result.proposals[0].id, "trace-writer-correction");
    assert.match(payload.result.proposals[0].rationale, /writer replaced/i);
  });
});
