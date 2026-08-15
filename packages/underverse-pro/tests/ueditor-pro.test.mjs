import assert from "node:assert/strict";
import test from "node:test";

import {
  createBroadcastChannelCollaborationAdapter,
  createMemoryUEditorVersionStore,
} from "../dist/ueditor.js";

test("memory version store isolates documents and sorts newest versions first", async () => {
  const store = createMemoryUEditorVersionStore();
  await store.save({
    id: "v1",
    documentId: "doc-1",
    html: "one",
    createdAt: "2030-01-01T00:00:00.000Z",
  });
  await store.save({
    id: "v2",
    documentId: "doc-1",
    html: "two",
    createdAt: "2030-01-02T00:00:00.000Z",
  });
  await store.save({
    id: "other",
    documentId: "doc-2",
    html: "other",
    createdAt: "2030-01-03T00:00:00.000Z",
  });

  const versions = await store.list("doc-1");
  assert.deepEqual(versions.map((version) => version.id), ["v2", "v1"]);
});

test("BroadcastChannel adapter sends remote document updates", async (t) => {
  if (typeof BroadcastChannel === "undefined") {
    t.skip("BroadcastChannel is unavailable in this Node runtime.");
    return;
  }

  const channelPrefix = `underverse-test-${Date.now()}`;
  const first = createBroadcastChannelCollaborationAdapter({
    channelPrefix,
    collaborator: { name: "First" },
  });
  const second = createBroadcastChannelCollaborationAdapter({
    channelPrefix,
    collaborator: { name: "Second" },
  });
  const firstController = new AbortController();
  const secondController = new AbortController();
  const remoteUpdate = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Broadcast update timed out.")), 1000);
    void second
      .connect({
        documentId: "doc",
        clientId: "second",
        signal: secondController.signal,
        onRemoteChange(change) {
          clearTimeout(timeout);
          resolve(change);
        },
        onPresenceChange() {},
      })
      .catch(reject);
  });
  await first.connect({
    documentId: "doc",
    clientId: "first",
    signal: firstController.signal,
    onRemoteChange() {},
    onPresenceChange() {},
  });

  first.publish({ documentId: "doc", html: "<p>Synced</p>", clientId: "first" });
  assert.deepEqual(await remoteUpdate, {
    documentId: "doc",
    html: "<p>Synced</p>",
    clientId: "first",
  });
  firstController.abort();
  secondController.abort();
});
