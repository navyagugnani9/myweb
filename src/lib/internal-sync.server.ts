import { supabaseAdmin } from "@/integrations/supabase/client.server";

type FormField = { label: string; value: string };

type FormSubmission = {
  externalId: string;
  formType: "Candidate Registration" | "Employer Requirement" | "Contact";
  fields: FormField[];
  attachment?: { filename: string; content: string };
};

function fieldValue(fields: FormField[], label: string): string | null {
  const value = fields.find((field) => field.label === label)?.value?.trim();
  return value && value !== "—" ? value : null;
}

function enquiryType(formType: FormSubmission["formType"]): "candidate" | "employer" | "contact" {
  if (formType === "Candidate Registration") return "candidate";
  if (formType === "Employer Requirement") return "employer";
  return "contact";
}

export async function syncWebsiteEnquiry(submission: FormSubmission): Promise<void> {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }

  let candidateId: string | null = null;
  if (submission.formType === "Candidate Registration") {
    const candidate = await supabaseAdmin
      .from("candidates" as never)
      .upsert(
        {
          external_id: submission.externalId,
          full_name: fieldValue(submission.fields, "Full Name") ?? "Website candidate",
          email: fieldValue(submission.fields, "Email"),
          phone: fieldValue(submission.fields, "Phone"),
          current_title: fieldValue(submission.fields, "Current Title"),
          current_organisation: fieldValue(submission.fields, "Current Organization"),
          experience: fieldValue(submission.fields, "Experience"),
          expertise: fieldValue(submission.fields, "Expertise"),
          location: fieldValue(submission.fields, "Preferred Location"),
          current_salary: fieldValue(submission.fields, "Current Salary"),
          expected_salary: fieldValue(submission.fields, "Expected Salary"),
          availability: fieldValue(submission.fields, "Actively Looking"),
          source: "website",
          status: "new",
          consent_status: "pending",
        } as never,
        { onConflict: "external_id" },
      )
      .select("id")
      .single();

    if (candidate.error) throw new Error(`Candidate sync failed: ${candidate.error.message}`);
    candidateId = (candidate.data as { id: string } | null)?.id ?? null;

    if (candidateId && submission.attachment) {
      const filePath = `${candidateId}/${submission.externalId}/${submission.attachment.filename.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const upload = await supabaseAdmin.storage
        .from("candidate-documents")
        .upload(filePath, Buffer.from(submission.attachment.content, "base64"), {
          contentType: "application/octet-stream",
          upsert: true,
        });
      if (upload.error) throw new Error(`CV upload failed: ${upload.error.message}`);

      const document = await supabaseAdmin.from("candidate_documents" as never).upsert(
        {
          candidate_id: candidateId,
          document_type: "cv",
          file_name: submission.attachment.filename,
          storage_path: filePath,
          file_size_bytes: Math.floor((submission.attachment.content.length * 3) / 4),
          source: "website",
          is_current: true,
        } as never,
        { onConflict: "candidate_id,storage_path" },
      );
      if (document.error) throw new Error(`CV record sync failed: ${document.error.message}`);
    }
  }

  const { error } = await supabaseAdmin.from("enquiries" as never).upsert(
    {
      external_id: submission.externalId,
      enquiry_type: enquiryType(submission.formType),
      name: fieldValue(submission.fields, "Full Name") ?? fieldValue(submission.fields, "Name"),
      email: fieldValue(submission.fields, "Email"),
      phone: fieldValue(submission.fields, "Phone"),
      subject: submission.formType,
      message: fieldValue(submission.fields, "Message"),
      source: "website",
      status: "new",
      review_required: true,
      converted_candidate_id: candidateId,
      metadata: {
        resume_filename: fieldValue(submission.fields, "Resume"),
        attachment_stored: Boolean(candidateId && submission.attachment),
      },
    } as never,
    { onConflict: "external_id", ignoreDuplicates: true },
  );

  if (error) {
    throw new Error(`Website enquiry sync failed: ${error.message}`);
  }
}
