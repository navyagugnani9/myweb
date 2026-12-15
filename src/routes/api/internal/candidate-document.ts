import { createFileRoute } from "@tanstack/react-router";
import { isAuthenticated } from "@/lib/team-auth.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const Route = createFileRoute("/api/internal/candidate-document")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await isAuthenticated(request))) {
          return Response.json({ error: "Not authenticated" }, { status: 401 });
        }
        const params = new URL(request.url).searchParams;
        const documentId = params.get("documentId");
        if (!documentId) return Response.json({ error: "Document is required" }, { status: 400 });

        const { data, error } = await supabaseAdmin
          .from("candidate_documents" as never)
          .select("storage_path, file_name, drive_url")
          .eq("id", documentId)
          .single();
        const document = data as { storage_path: string | null; file_name: string; drive_url?: string | null } | null;
        if (error || !document) {
          return Response.json({ error: "Document not found" }, { status: 404 });
        }

        if (!document.storage_path && document.drive_url) {
          return Response.json({ fileName: document.file_name, url: document.drive_url });
        }
        if (!document.storage_path) {
          return Response.json({ error: "Document link unavailable" }, { status: 404 });
        }

        const signed = await supabaseAdmin.storage
          .from("candidate-documents")
          .createSignedUrl(document.storage_path, 60);
        if (signed.error || !signed.data?.signedUrl) {
          return Response.json({ error: "Document link unavailable" }, { status: 502 });
        }
        return Response.json({ fileName: document.file_name, url: signed.data.signedUrl });
      },
    },
  },
});
