import { createFileRoute } from "@tanstack/react-router";
import { isAuthenticated } from "@/lib/team-auth.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const Route = createFileRoute("/api/internal/vacancies")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
        const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
        let builder = supabaseAdmin.from("vacancies" as never)
          .select("id, title, department, location, employment_type, salary_range, status, priority, opened_at, client_id, clients(name)")
          .order("updated_at", { ascending: false }).limit(100);
        if (query) builder = builder.or(`title.ilike.%${query}%,department.ilike.%${query}%,location.ilike.%${query}%`);
        const { data, error } = await builder;
        if (error) return Response.json({ configured: false, vacancies: [] });
        return Response.json({ configured: true, vacancies: data ?? [] });
      },
      POST: async ({ request }) => {
        if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
        const body = await request.json() as { title?: string; client_id?: string; department?: string; location?: string; employment_type?: string; salary_range?: string; priority?: string };
        if (!body.title?.trim()) return Response.json({ error: "Vacancy title is required" }, { status: 400 });
        const { data, error } = await supabaseAdmin.from("vacancies" as never).insert({ title: body.title.trim(), client_id: body.client_id || null, department: body.department?.trim() || null, location: body.location?.trim() || null, employment_type: body.employment_type?.trim() || null, salary_range: body.salary_range?.trim() || null, priority: body.priority || "medium", status: "open", opened_at: new Date().toISOString().slice(0, 10) } as never).select("id, title, department, location, employment_type, salary_range, status, priority, opened_at, client_id").single();
        if (error) return Response.json({ error: "Vacancy could not be added" }, { status: 500 });
        await supabaseAdmin.from("activity_log" as never).insert({ entity_type: "vacancy", entity_id: (data as { id: string }).id, action: "created", details: { title: body.title } } as never);
        return Response.json({ vacancy: data }, { status: 201 });
      },
      PATCH: async ({ request }) => {
        if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
        const body = await request.json() as { id?: string; status?: string; priority?: string };
        const allowedStatus = new Set(["draft", "open", "on_hold", "closed", "filled"]);
        if (!body.id || !body.status || !allowedStatus.has(body.status)) return Response.json({ error: "Vacancy and valid status are required" }, { status: 400 });
        const { data, error } = await supabaseAdmin.from("vacancies" as never).update({ status: body.status, priority: body.priority, updated_at: new Date().toISOString() } as never).eq("id", body.id).select("id, title, status, priority").single();
        if (error) return Response.json({ error: "Vacancy could not be updated" }, { status: 500 });
        await supabaseAdmin.from("activity_log" as never).insert({ entity_type: "vacancy", entity_id: body.id, action: "status_changed", details: { status: body.status } } as never);
        return Response.json({ vacancy: data });
      },
    },
  },
});
