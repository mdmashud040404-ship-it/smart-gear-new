// Deploy with Supabase CLI. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY as Edge Function secrets.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const auth = req.headers.get("Authorization") || "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, serviceKey);
  const token = auth.replace("Bearer ", "");
  const { data: { user }, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { data: caller } = await admin.from("profiles").select("role").eq("id", user.id).single();
  if (caller?.role !== "owner") return Response.json({ error: "Owner only" }, { status: 403 });
  const { email } = await req.json();
  if (typeof email !== "string" || !email.includes("@")) return Response.json({ error: "Valid email required" }, { status: 400 });
  const { count } = await admin.from("profiles").select("*", { count: "exact", head: true }).eq("role", "admin");
  if ((count ?? 0) >= 20) return Response.json({ error: "Maximum 20 admins reached" }, { status: 409 });
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email);
  if (error) return Response.json({ error: error.message }, { status: 400 });
  const { error: updateErr } = await admin.from("profiles").update({ role: "admin" }).eq("id", data.user.id);
  if (updateErr) return Response.json({ error: updateErr.message }, { status: 500 });
  await admin.from("admin_audit_log").insert({ actor_id: user.id, action: "invite_admin", target: email });
  return Response.json({ ok: true });
});
