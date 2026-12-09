/**
 * Owner-scoped saved-file access handlers.
 *
 * Dependencies are injected so authorization and storage ordering can be
 * tested with isolated Supabase doubles. Production routes provide the
 * NextResponse JSON adapter and server Supabase client factory.
 */
export function createFileAccessHandlers({ createClient, json }) {
  if (typeof createClient !== "function" || typeof json !== "function") {
    throw new TypeError("createClient and json dependencies are required.");
  }

  async function authenticate(supabase) {
    try {
      const { data: { user } = {}, error } = await supabase.auth.getUser();
      return error || !user ? null : user;
    } catch {
      return null;
    }
  }

  async function findOwnedFile(supabase, id, userId, fields) {
    return supabase.from("user_files")
      .select(fields)
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();
  }

  async function GET(_request, { params }) {
    const { id } = await params;
    const supabase = await createClient();
    const user = await authenticate(supabase);
    if (!user) return json({ error: "Please sign in." }, { status: 401 });

    const { data: file, error } = await findOwnedFile(
      supabase, id, user.id, "id, bucket_id, object_path, original_filename",
    );
    if (error || !file) return json({ error: "File not found." }, { status: 404 });

    const { data, error: signError } = await supabase.storage
      .from(file.bucket_id)
      .createSignedUrl(file.object_path, 60);
    if (signError || !data?.signedUrl) {
      return json({ error: "Could not open this file." }, { status: 500 });
    }
    return json({ url: data.signedUrl, filename: file.original_filename });
  }

  async function DELETE(_request, { params }) {
    const { id } = await params;
    const supabase = await createClient();
    const user = await authenticate(supabase);
    if (!user) return json({ error: "Please sign in." }, { status: 401 });

    const { data: file, error } = await findOwnedFile(
      supabase, id, user.id, "id, bucket_id, object_path",
    );
    if (error || !file) return json({ error: "File not found." }, { status: 404 });

    const { error: storageError } = await supabase.storage
      .from(file.bucket_id)
      .remove([file.object_path]);
    if (storageError) return json({ error: "Could not delete the stored file." }, { status: 500 });

    const { error: deleteError } = await supabase.from("user_files")
      .delete().eq("id", id).eq("user_id", user.id);
    if (deleteError) {
      return json(
        { error: "File was removed from storage but its record could not be deleted." },
        { status: 500 },
      );
    }
    return json({ success: true });
  }

  return { GET, DELETE };
}
