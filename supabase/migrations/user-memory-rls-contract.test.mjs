import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const migration = readFileSync(
  new URL("./20261116041250_aahana_private_user_memory.sql", import.meta.url),
  "utf8",
);

describe("private user-memory RLS contract", () => {
  it("enables row-level security on both private memory tables", () => {
    assert.match(migration, /alter table public\\.user_memory_settings enable row level security;/);
    assert.match(migration, /alter table public\\.user_memories enable row level security;/);
  });

  it("scopes every settings policy to the authenticated row owner", () => {
    for (const action of ["select", "insert", "update"]) {
      assert.match(migration, new RegExp(
        `create policy user_memory_settings_${action}_own[\\s\\S]*?for ${action} to authenticated`,
      ));
    }
    assert.match(migration, /user_memory_settings_select_own[\\s\\S]*?using \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)/);
    assert.match(migration, /user_memory_settings_insert_own[\\s\\S]*?with check \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)/);
    assert.match(migration, /user_memory_settings_update_own[\\s\\S]*?using \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)[\\s\\S]*?with check \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)/);
  });

  it("scopes select, insert, update and delete policies to the memory owner", () => {
    for (const action of ["select", "insert", "update", "delete"]) {
      assert.match(migration, new RegExp(
        `create policy user_memories_${action}_own[\\s\\S]*?for ${action} to authenticated`,
      ));
    }
    assert.match(migration, /user_memories_select_own[\\s\\S]*?using \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)/);
    assert.match(migration, /user_memories_insert_own[\\s\\S]*?with check \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)/);
    assert.match(migration, /user_memories_update_own[\\s\\S]*?using \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)[\\s\\S]*?with check \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)/);
    assert.match(migration, /user_memories_delete_own[\\s\\S]*?using \\(\\(select auth\\.uid\\(\\)\\) = user_id\\)/);
  });

  it("does not grant anonymous access to either memory table", () => {
    assert.match(migration, /revoke all on public\\.user_memory_settings from anon;/);
    assert.match(migration, /revoke all on public\\.user_memories from anon;/);
  });

  it("limits direct authenticated grants to the operations covered by owner policies", () => {
    assert.match(migration, /grant select, insert, update on public\\.user_memory_settings to authenticated;/);
    assert.match(migration, /grant select, insert, update, delete on public\\.user_memories to authenticated;/);
  });
});
