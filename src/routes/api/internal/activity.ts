import { createFileRoute } from "@tanstack/react-router";
import { isAuthenticated } from "@/lib/team-auth.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const Route = createFileRoute("/api/internal/activity")({
  server: { handlers: { GET: async ({ request }) => {
    if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
    const { data, error } = await supabaseAdmin.from("activity_log" as never).select("id, entity_type, entity_id, action, details, created_at").order("created_at", { ascending: false }).limit(100);
    if (error) return Response.json({ configured: false, activity: [] });
    return Response.json({ configured: true, activity: data ?? [] });
  } } },
});
