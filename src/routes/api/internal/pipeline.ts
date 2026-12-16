import { createFileRoute } from "@tanstack/react-router";
import { isAuthenticated } from "@/lib/team-auth.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const resources = new Set(["applications", "interviews", "agreements", "invoices"]);

export const Route = createFileRoute("/api/internal/pipeline")({
  server: { handlers: {
    GET: async ({ request }) => {
      if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
      const resource = new URL(request.url).searchParams.get("resource") ?? "";
      if (!resources.has(resource)) return Response.json({ error: "Invalid resource" }, { status: 400 });
      const selections: Record<string, string> = {
        applications: "id, stage, submitted_at, last_contacted_at, notes, vacancy_id, candidate_id, vacancies(title, clients(name)), candidates(full_name, current_title)",
        interviews: "id, scheduled_at, round, interviewer, status, feedback, application_id, applications(vacancies(title), candidates(full_name))",
        agreements: "id, agreement_type, status, signed_at, notes, client_id, vacancy_id, clients(name), vacancies(title)",
        invoices: "id, invoice_number, amount, currency, status, issued_on, due_on, paid_on, notes, client_id, vacancy_id, clients(name), vacancies(title)",
      };
      const { data, error } = await supabaseAdmin.from(resource as never).select(selections[resource]).order("created_at", { ascending: false }).limit(200);
      if (error) return Response.json({ configured: false, items: [] });
      return Response.json({ configured: true, items: data ?? [] });
    },
    POST: async ({ request }) => {
      if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
      const isMultipart = request.headers.get("content-type")?.includes("multipart/form-data") ?? false;
      let body: { resource?: string; [key: string]: unknown };
      let uploadedDocumentId: string | null = null;
      let uploadedStoragePath: string | null = null;
      if (isMultipart) {
        const form = await request.formData();
        body = Object.fromEntries([...form.entries()].filter(([key]) => key !== "cv")) as { resource?: string; [key: string]: unknown };
        const file = form.get("cv");
        if (body.resource !== "applications") return Response.json({ error: "CV attachments are supported for submissions only" }, { status: 400 });
        if (file instanceof File && file.size > 10 * 1024 * 1024) return Response.json({ error: "CV must be 10 MB or smaller" }, { status: 400 });
        if (file instanceof File && file.size > 0) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-120) || "candidate-cv";
          uploadedStoragePath = `${String(body.candidate_id)}/${crypto.randomUUID()}-${safeName}`;
          const upload = await supabaseAdmin.storage.from("candidate-documents").upload(uploadedStoragePath, file, { contentType: file.type || "application/octet-stream", upsert: false });
          if (upload.error) return Response.json({ error: "CV could not be uploaded" }, { status: 500 });
          const document = await supabaseAdmin.from("candidate_documents" as never).insert({ candidate_id: body.candidate_id, document_type: "cv", file_name: file.name, storage_path: uploadedStoragePath, mime_type: file.type || null, file_size_bytes: file.size, source: "Internal portal submission" } as never).select("id").single();
          if (document.error || !document.data) {
            await supabaseAdmin.storage.from("candidate-documents").remove([uploadedStoragePath]);
            return Response.json({ error: "CV record could not be created" }, { status: 500 });
          }
          uploadedDocumentId = (document.data as { id: string }).id;
        }
      } else {
        body = await request.json() as { resource?: string; [key: string]: unknown };
      }
      if (!body.resource || !resources.has(body.resource)) return Response.json({ error: "Invalid resource" }, { status: 400 });
      const { resource, ...payload } = body;
      if (resource === "applications" && payload.stage === "submitted" && !payload.submitted_at) payload.submitted_at = new Date().toISOString();
      const { data, error } = await supabaseAdmin.from(resource as never).insert(payload as never).select("*").single();
      if (error) {
        if (uploadedDocumentId) await supabaseAdmin.from("candidate_documents" as never).delete().eq("id", uploadedDocumentId);
        if (uploadedStoragePath) await supabaseAdmin.storage.from("candidate-documents").remove([uploadedStoragePath]);
        return Response.json({ error: "Record could not be added", detail: error.message }, { status: 500 });
      }
      const details = uploadedDocumentId ? { ...payload, candidate_document_id: uploadedDocumentId } : payload;
      await supabaseAdmin.from("activity_log" as never).insert({ entity_type: resource.slice(0, -1), entity_id: (data as { id: string }).id, action: "created", details } as never);
      return Response.json({ item: data }, { status: 201 });
    },
    PATCH: async ({ request }) => {
      if (!(await isAuthenticated(request))) return Response.json({ error: "Not authenticated" }, { status: 401 });
      const body = await request.json() as { resource?: string; id?: string; status?: string; notes?: string; feedback?: string };
      if (!body.resource || !resources.has(body.resource) || !body.id || !body.status) return Response.json({ error: "Resource, record and status are required" }, { status: 400 });
      const changes = { status: body.status, ...(body.notes !== undefined ? { notes: body.notes } : {}), ...(body.feedback !== undefined ? { feedback: body.feedback } : {}) };
      const { data, error } = await supabaseAdmin.from(body.resource as never).update(changes as never).eq("id", body.id).select("*").single();
      if (error) return Response.json({ error: "Record could not be updated" }, { status: 500 });
      await supabaseAdmin.from("activity_log" as never).insert({ entity_type: body.resource.slice(0, -1), entity_id: body.id, action: "status_changed", details: { status: body.status } } as never);
      return Response.json({ item: data });
    },
  } },
});
