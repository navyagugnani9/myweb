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
    },
  },
});
