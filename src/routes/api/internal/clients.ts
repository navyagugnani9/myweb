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
        const body = (await request.json()) as { id?: string; status?: string; name?: string; sector?: string; city?: string; salary_range?: string };
        const allowed = new Set(["prospect", "active", "paused", "closed", "not_converted"]);
        if (!body.id || !body.status || !allowed.has(body.status)) return Response.json({ error: "Client and valid status are required" }, { status: 400 });
        const changes = { status: body.status, ...(body.name !== undefined ? { name: body.name.trim() } : {}), ...(body.sector !== undefined ? { sector: body.sector.trim() || null } : {}), ...(body.city !== undefined ? { city: body.city.trim() || null } : {}), ...(body.salary_range !== undefined ? { salary_range: body.salary_range.trim() || null } : {}), updated_at: new Date().toISOString() };
        const { data, error } = await supabaseAdmin.from("clients" as never).update(changes as never).eq("id", body.id).select("id, name, sector, city, salary_range, status").single();
        if (error) return Response.json({ error: "Client could not be updated" }, { status: 500 });
        await supabaseAdmin.from("activity_log" as never).insert({ entity_type: "client", entity_id: body.id, action: "updated", details: changes } as never);
        return Response.json({ client: data });
      },
      POST: async ({ request }) => {
        if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
        const body = (await request.json()) as { name?: string; sector?: string; city?: string; salary_range?: string };
        if (!body.name?.trim()) return Response.json({ error: "Client name is required" }, { status: 400 });
        const { data, error } = await supabaseAdmin.from("clients" as never).insert({ name: body.name.trim(), sector: body.sector?.trim() || null, city: body.city?.trim() || null, salary_range: body.salary_range?.trim() || null, status: "prospect", source: "Portal entry" } as never).select("id, name, sector, city, salary_range, status").single();
        if (error) return Response.json({ error: "Client could not be added" }, { status: 500 });
        await supabaseAdmin.from("activity_log" as never).insert({ entity_type: "client", entity_id: (data as { id: string }).id, action: "created", details: { name: body.name } } as never);
        return Response.json({ client: data }, { status: 201 });
      },
    },
  },
});
