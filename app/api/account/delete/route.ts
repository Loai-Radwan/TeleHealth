import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!accessToken) return NextResponse.json({ error: "A signed-in session is required." }, { status: 401 });
  if (!url || !anonKey || !serviceRoleKey) {
    return NextResponse.json({ error: "Account deletion is not configured. Add SUPABASE_SERVICE_ROLE_KEY to the server environment and restart the app." }, { status: 503 });
  }

  const authClient = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: { user }, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid or expired. Sign in again." }, { status: 401 });

  const adminClient = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
  // Hide a provider's public listing before removing their auth account.
  const { error: unpublishError } = await adminClient.from("doctors").update({ published: false }).eq("user_id", user.id);
  if (unpublishError) return NextResponse.json({ error: "Could not safely remove the account's public doctor listing. No account was deleted." }, { status: 500 });

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteError) return NextResponse.json({ error: "Supabase could not delete this account. Please try again or contact the platform administrator." }, { status: 500 });
  return NextResponse.json({ success: true });
}
