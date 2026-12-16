import { createFileRoute } from "@tanstack/react-router";
import { isAuthenticated } from "@/lib/team-auth.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const Route = createFileRoute("/api/internal/candidates")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await isAuthenticated(request))) {
          return Response.json({ error: "Not authenticated" }, { status: 401 });
        }
        if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
          return Response.json({ configured: false, candidates: [] });
        }

        const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
        let builder = supabaseAdmin
          .from("candidates" as never)
          .select(
            "id, full_name, current_title, current_organisation, experience, location, preferred_locations, current_salary, expected_salary, cv_sent_at, last_received_at, status, source, candidate_documents(id, file_name, storage_path, drive_url)",
          )
          .order("created_at", { ascending: false })
          .limit(50);
        if (query)
          builder = builder.or(
            `full_name.ilike.%${query}%,email.ilike.%${query}%,current_title.ilike.%${query}%`,
          );
        const { data, error } = await builder;
        if (error) return Response.json({ configured: false, candidates: [] });
        return Response.json({ configured: true, candidates: data ?? [] });
      },
      POST: async ({ request }) => {
        if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
        const body = (await request.json()) as { full_name?: string; email?: string; current_title?: string; location?: string; current_salary?: string; expected_salary?: string };
        if (!body.full_name?.trim()) return Response.json({ error: "Candidate name is required" }, { status: 400 });
        const { data, error } = await supabaseAdmin.from("candidates" as never).insert({ full_name: body.full_name.trim(), external_id: `portal:${Date.now()}:${body.full_name.trim().toLowerCase()}`, email: body.email?.trim() || null, current_title: body.current_title?.trim() || null, location: body.location?.trim() || null, current_salary: body.current_salary?.trim() || null, expected_salary: body.expected_salary?.trim() || null, source: "Portal entry", status: "new" } as never).select("id, full_name, current_title, current_organisation, experience, location, preferred_locations, current_salary, expected_salary, cv_sent_at, last_received_at, status, source, candidate_documents(id, file_name, storage_path, drive_url)").single();
        if (error) return Response.json({ error: "Candidate could not be added" }, { status: 500 });
        await supabaseAdmin.from("activity_log" as never).insert({ entity_type: "candidate", entity_id: (data as { id: string }).id, action: "created", details: { name: body.full_name } } as never);
        return Response.json({ candidate: data }, { status: 201 });
      },
      PATCH: async ({ request }) => {
        if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
        const body = (await request.json()) as { id?: string; full_name?: string; current_title?: string; location?: string; current_salary?: string; expected_salary?: string; status?: string };
        if (!body.id || !body.full_name?.trim()) return Response.json({ error: "Candidate id and name are required" }, { status: 400 });
        const updates = {
          full_name: body.full_name.trim(),
          current_title: body.current_title?.trim() || null,
          location: body.location?.trim() || null,
          current_salary: body.current_salary?.trim() || null,
          expected_salary: body.expected_salary?.trim() || null,
          ...(body.status ? { status: body.status } : {}),
        };
        const { data, error } = await supabaseAdmin.from("candidates" as never).update(updates as never).eq("id", body.id).select("id, full_name, current_title, current_organisation, experience, location, preferred_locations, current_salary, expected_salary, cv_sent_at, last_received_at, status, source, candidate_documents(id, file_name, storage_path, drive_url)").single();
        if (error) return Response.json({ error: "Candidate could not be updated" }, { status: 500 });
        await supabaseAdmin.from("activity_log" as never).insert({ entity_type: "candidate", entity_id: body.id, action: "updated", details: { name: body.full_name } } as never);
        return Response.json({ candidate: data });
      },
    },
  },
});
