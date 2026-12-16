import { createFileRoute } from "@tanstack/react-router";
import { isAuthenticated } from "@/lib/team-auth.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const tables = ["candidates", "vacancies", "enquiries", "candidate_documents", "applications", "interviews", "activity_log"] as const;

export const Route = createFileRoute("/api/internal/overview")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await isAuthenticated(request))) {
          return Response.json({ error: "Not authenticated" }, { status: 401 });
        }
        if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
          return Response.json({ configured: false, counts: null });
        }

        const results = await Promise.all(
          tables.map((table) =>
            supabaseAdmin
              .from(table as never)
              .select("id", { count: "exact", head: true })
              .then((result) => ({ table, count: result.count ?? 0, error: result.error })),
          ),
        );
        const failed = results.find((result) => result.error);
        if (failed) {
          return Response.json({ configured: false, counts: null }, { status: 200 });
        }

        const counts = Object.fromEntries(results.map((result) => [result.table, result.count]));
        return Response.json({ configured: true, counts });
      },
    },
  },
});
