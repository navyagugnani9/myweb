import { createFileRoute } from "@tanstack/react-router";
import { isAuthenticated } from "@/lib/team-auth.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const Route = createFileRoute("/api/internal/clients")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
        const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
        let builder = supabaseAdmin.from("clients" as never)
          .select("id, name, sector, city, salary_range, status, source")
          .order("created_at", { ascending: false }).limit(100);
        if (query) builder = builder.or(`name.ilike.%${query}%,sector.ilike.%${query}%,city.ilike.%${query}%`);
        const { data, error } = await builder;
        if (error) return Response.json({ configured: false, clients: [] });
        return Response.json({ configured: true, clients: data ?? [] });
      },
      PATCH: async ({ request }) => {
        if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
        const body = (await request.json()) as { id?: string; status?: string };
        const allowed = new Set(["prospect", "active", "paused", "closed", "not_converted"]);
        if (!body.id || !body.status || !allowed.has(body.status)) return Response.json({ error: "Client and valid status are required" }, { status: 400 });
        const { data, error } = await supabaseAdmin.from("clients" as never).update({ status: body.status, updated_at: new Date().toISOString() } as never).eq("id", body.id).select("id, name, sector, city, salary_range, status").single();
        if (error) return Response.json({ error: "Client could not be updated" }, { status: 500 });
        return Response.json({ client: data });
      },
    },
  },
});
