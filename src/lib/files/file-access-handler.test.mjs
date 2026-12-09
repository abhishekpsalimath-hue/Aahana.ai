import test from "node:test";
import assert from "node:assert/strict";
import { createFileAccessHandlers } from "./file-access-handler.mjs";

function createHarness({
  user = { id: "user-a" },
  authError = null,
  authThrows = false,
  file = { id: "file-1", bucket_id: "aahana-private", object_path: "user-a/personal/file-1.pdf", original_filename: "notes.pdf" },
  lookupError = null,
  signedUrl = "https://signed.example/file",
  signError = null,
  storageError = null,
  deleteError = null,
} = {}) {
  const calls = { filters: [], selected: [], signed: [], removed: [], deleted: [] };
  const supabase = {
    auth: { getUser: async () => {
      if (authThrows) throw new Error("auth service unavailable");
      return { data: { user }, error: authError };
    } },
    from(table) {
      assert.equal(table, "user_files");
      return {
        select(fields) {
          calls.selected.push(fields);
          return {
            eq(column, value) {
              calls.filters.push(["select", column, value]);
              return this;
            },
            maybeSingle: async () => ({ data: file, error: lookupError }),
          };
        },
        delete() {
          return {
            eq(column, value) {
              calls.deleted.push([column, value]);
              return this;
            },
            then(resolve, reject) {
              return Promise.resolve({ error: deleteError }).then(resolve, reject);
            },
          };
        },
      };
    },
    storage: {
      from(bucket) {
        return {
          createSignedUrl: async (path, seconds) => {
            calls.signed.push([bucket, path, seconds]);
            return { data: signedUrl ? { signedUrl } : null, error: signError };
          },
          remove: async (paths) => {
            calls.removed.push([bucket, paths]);
            return { error: storageError };
          },
        };
      },
    },
  };
  const responses = [];
  const handlers = createFileAccessHandlers({
    createClient: async () => supabase,
    json: (body, init = {}) => {
      const response = { body, status: init.status || 200 };
      responses.push(response);
      return response;
    },
  });
  return { ...handlers, calls, responses };
}

const context = { params: Promise.resolve({ id: "file-1" }) };

test("GET rejects unauthenticated access before querying file metadata", async () => {
  const h = createHarness({ user: null });
  const response = await h.GET(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 401);
  assert.deepEqual(h.calls.filters, []);
  assert.deepEqual(h.calls.signed, []);
});

test("GET scopes lookup to both file id and authenticated owner before signing", async () => {
  const h = createHarness();
  const response = await h.GET(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 200);
  assert.deepEqual(h.calls.filters, [
    ["select", "id", "file-1"],
    ["select", "user_id", "user-a"],
  ]);
  assert.deepEqual(h.calls.signed, [["aahana-private", "user-a/personal/file-1.pdf", 60]]);
  assert.deepEqual(response.body, { url: "https://signed.example/file", filename: "notes.pdf" });
});

test("GET returns indistinguishable not-found response for another owner's file", async () => {
  const h = createHarness({ file: null });
  const response = await h.GET(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { error: "File not found." });
  assert.deepEqual(h.calls.signed, []);
});

test("GET never returns an empty or failed signed URL", async () => {
  const h = createHarness({ signedUrl: null });
  const response = await h.GET(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 500);
});

test("DELETE rejects another owner's file before touching storage", async () => {
  const h = createHarness({ file: null });
  const response = await h.DELETE(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 404);
  assert.deepEqual(h.calls.removed, []);
  assert.deepEqual(h.calls.deleted, []);
});

test("DELETE removes only the authenticated owner's object then deletes the owner-scoped row", async () => {
  const h = createHarness();
  const response = await h.DELETE(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 200);
  assert.deepEqual(h.calls.removed, [["aahana-private", ["user-a/personal/file-1.pdf"]]]);
  assert.deepEqual(h.calls.deleted, [["id", "file-1"], ["user_id", "user-a"]]);
  assert.deepEqual(response.body, { success: true });
});

test("DELETE does not remove the database row when storage deletion fails", async () => {
  const h = createHarness({ storageError: new Error("storage unavailable") });
  const response = await h.DELETE(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 500);
  assert.deepEqual(h.calls.deleted, []);
});

test("DELETE reports the partial failure when object removal succeeds but row deletion fails", async () => {
  const h = createHarness({ deleteError: new Error("database unavailable") });
  const response = await h.DELETE(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 500);
  assert.equal(h.calls.removed.length, 1);
  assert.deepEqual(h.calls.deleted, [["id", "file-1"], ["user_id", "user-a"]]);
  assert.match(response.body.error, /removed from storage/);
});

test("fails closed when Supabase authentication itself throws", async () => {
  const h = createHarness({ authThrows: true, user: { id: "user-a" } });
  const response = await h.GET(new Request("https://app.test/api/files/file-1"), context);
  assert.equal(response.status, 401);
  assert.deepEqual(h.calls.filters, []);
});
