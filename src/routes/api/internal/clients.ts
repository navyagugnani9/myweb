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
          .select("id, name, sector, city, status, source")
          .order("created_at", { ascending: false }).limit(100);
        if (query) builder = builder.or(`name.ilike.%${query}%,sector.ilike.%${query}%,city.ilike.%${query}%`);
        const { data, error } = await builder;
        if (error) return Response.json({ configured: false, clients: [] });
        return Response.json({ configured: true, clients: data ?? [] });
      },
    },
  },
});
