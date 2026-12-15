import { createHash } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { isAuthenticated } from "@/lib/team-auth.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type CandidateInput = Record<string, unknown> & { source_tabs?: string[] };
type ClientInput = Record<string, unknown> & { source_tabs?: string[] };
type EnquiryInput = Record<string, unknown>;
type DocumentInput = Record<string, unknown>;

function text(value: unknown): string | null {
  const result = String(value ?? "").trim();
  return result && result !== "Not provided" ? result : null;
}

function stableUuid(value: string): string {
  const hash = createHash("sha256").update(value).digest("hex").slice(0, 32);
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20)}`;
}

function bodyValue(body: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) if (body[key] !== undefined) return body[key];
  return null;
}

function dateValue(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function clientStatus(value: unknown): "prospect" | "active" | "paused" | "closed" | "not_converted" {
  const status = text(value)?.toLowerCase() ?? "";
  if (status.includes("closed") || status.includes("declined") || status.includes("deferred") || status.includes("no current mandate")) return "not_converted";
  if (status.includes("hold")) return "paused";
  if (status.includes("ongoing") || status.includes("contract") || status.includes("contacted") || status.includes("hiring")) return "active";
  return "prospect";
}

export const Route = createFileRoute("/api/internal/import")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await isAuthenticated(request))) {
          return Response.json({ error: "Not authenticated" }, { status: 401 });
        }

        const payload = (await request.json()) as {
          candidates?: CandidateInput[];
          clients?: ClientInput[];
          enquiries?: EnquiryInput[];
          documents?: DocumentInput[];
        };

        const candidates = (payload.candidates ?? []).map((row) => {
          const externalId = text(bodyValue(row, "Candidate ID", "external_id"));
          const email = text(bodyValue(row, "Email", "email"));
          const name = text(bodyValue(row, "Name", "Full Name", "full_name")) ?? "Unnamed candidate";
          return {
            id: stableUuid(`candidate:${externalId ?? email ?? name}`),
            external_id: externalId ?? `import:${email ?? name}`,
            full_name: name,
            email,
            phone: text(bodyValue(row, "Phone", "phone")),
            current_title: text(bodyValue(row, "Title / Role", "Current Title", "current_title")),
            current_organisation: text(bodyValue(row, "Current Organisation", "Current Organization", "current_organisation")),
            experience: text(bodyValue(row, "Experience (as supplied)", "Experience", "experience")),
            expertise: text(bodyValue(row, "Expertise", "expertise")),
            location: text(bodyValue(row, "City", "Preferred Location", "Preferred Locations", "location")),
            preferred_locations: text(bodyValue(row, "Preferred Locations", "Preferred Location", "preferred_locations")),
            current_salary: text(bodyValue(row, "Current Salary (as supplied)", "Current Salary", "current_salary")),
            expected_salary: text(bodyValue(row, "Expected Salary (as supplied)", "Expected Salary", "expected_salary")),
            availability: text(bodyValue(row, "Availability (as supplied)", "Actively Looking", "availability")),
            cv_sent_at: dateValue(bodyValue(row, "Last Outreach Found", "CV Sent Date", "cv_sent_at")),
            last_received_at: dateValue(bodyValue(row, "Last Received", "last_received_at")),
            source: text(bodyValue(row, "source", "Source Email")) ?? "Google Sheets import",
            notes: JSON.stringify({ source_tabs: row.source_tabs ?? [], imported_at: new Date().toISOString() }),
          };
        });

        const clients = (payload.clients ?? []).map((row) => {
          const name = text(bodyValue(row, "Organisation", "Organization", "name")) ?? "Unnamed client";
          return {
            id: stableUuid(`client:${name.toLowerCase()}`),
            name,
            sector: text(bodyValue(row, "Sector", "Organization Type", "industry")),
            city: text(bodyValue(row, "Location", "city")),
            salary_range: text(bodyValue(row, "Salary budget", "Salary Range", "salary_range")),
            status: clientStatus(bodyValue(row, "Status", "status")),
            source: text(row.source) ?? "Google Sheets import",
            notes: JSON.stringify({ source_tabs: row.source_tabs ?? [], imported_at: new Date().toISOString(), source_row: row }),
          };
        });

        const enquiries = (payload.enquiries ?? []).map((row, index) => {
          const externalId = text(row.external_id) ?? `import-enquiry-${index}`;
          const type = text(row.type) === "employer" ? "employer" : text(row.type) === "candidate" ? "candidate" : "contact";
          return {
            id: stableUuid(`enquiry:${externalId}`),
            external_id: externalId,
            enquiry_type: type,
            name: text(row.name),
            email: text(row.email),
            phone: text(row.phone),
            subject: text(row.subject),
            message: text(row.message),
            source: "Google Sheets import",
            status: "new",
            review_required: true,
            metadata: { source_tab: row.source_tab, imported_at: new Date().toISOString(), ...(row.metadata ?? {}) },
          };
        });

        const documents = (payload.documents ?? []).map((row) => {
          const candidateKey = text(bodyValue(row, "candidate_key", "external_id", "email", "name"));
          const driveFileId = text(bodyValue(row, "drive_file_id", "file_id"));
          const fileName = text(bodyValue(row, "file_name", "name")) ?? "CV";
          if (!candidateKey || !driveFileId) return null;
          return {
            id: stableUuid(`document:${driveFileId}`),
            candidate_id: stableUuid(`candidate:${candidateKey}`),
            document_type: "cv",
            file_name: fileName,
            drive_file_id: driveFileId,
            drive_url: text(bodyValue(row, "drive_url", "url")),
            storage_path: null,
            mime_type: text(bodyValue(row, "mime_type", "mimeType")),
            source: "Google Drive import",
            is_current: true,
          };
        }).filter(Boolean);

        const errors: string[] = [];
        if (candidates.length) {
          const { error } = await supabaseAdmin.from("candidates").upsert(candidates, { onConflict: "id" });
          if (error) errors.push(`candidates: ${error.message}`);
        }
        if (clients.length) {
          const { error } = await supabaseAdmin.from("clients").upsert(clients, { onConflict: "id" });
          if (error) errors.push(`clients: ${error.message}`);
        }
        if (enquiries.length) {
          const { error } = await supabaseAdmin.from("enquiries").upsert(enquiries, { onConflict: "id" });
          if (error) errors.push(`enquiries: ${error.message}`);
        }
        if (documents.length) {
          const { error } = await supabaseAdmin.from("candidate_documents").upsert(documents, { onConflict: "id" });
          if (error) errors.push(`documents: ${error.message}`);
        }

        if (errors.length) return Response.json({ error: errors }, { status: 500 });
        return Response.json({ imported: { candidates: candidates.length, clients: clients.length, enquiries: enquiries.length, documents: documents.length } });
      },
    },
  },
});
