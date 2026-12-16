import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Activity,
  BriefcaseBusiness,
  Building2,
  ChevronRight,
  FileText,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/internal")({
  head: () => ({
    meta: [
      { title: "Internal Portal | AcadHire" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: InternalPortal,
});

type ModuleKey = "Overview" | "Candidates" | "Clients" | "Vacancies" | "Submissions" | "Interviews" | "Agreements" | "Invoices" | "CV Library" | "Activity";

type OverviewCounts = {
  candidates: number;
  vacancies: number;
  enquiries: number;
  candidate_documents: number;
  applications?: number;
  interviews?: number;
  activity_log?: number;
};

type CandidateRecord = {
  id: string;
  full_name: string;
  email?: string | null;
  current_title: string | null;
  current_organisation: string | null;
  experience: string | null;
  location: string | null;
  preferred_locations: string | null;
  current_salary: string | null;
  expected_salary: string | null;
  cv_sent_at: string | null;
  last_received_at: string | null;
  status: string;
  candidate_documents?: Array<{ id: string; file_name: string; storage_path: string | null }>;
};
type ClientRecord = { id: string; name: string; sector: string | null; city: string | null; salary_range: string | null; status: string };
type VacancyRecord = { id: string; title: string; department: string | null; location: string | null; employment_type: string | null; salary_range: string | null; status: string; priority: string; opened_at: string | null; client_id: string | null; clients?: { name?: string } | null };
type ActivityRecord = { id: string; entity_type: string; entity_id: string | null; action: string; details: Record<string, string> | null; created_at: string };
type PipelineRecord = { id: string; status?: string; stage?: string; notes?: string | null; feedback?: string | null; submitted_at?: string | null; scheduled_at?: string | null; interviewer?: string | null; signed_at?: string | null; agreement_type?: string; invoice_number?: string | null; amount?: number | null; currency?: string; due_on?: string | null; vacancies?: { title?: string; clients?: { name?: string } | null } | null; candidates?: { full_name?: string; current_title?: string | null } | null; applications?: { vacancies?: { title?: string } | null; candidates?: { full_name?: string } | null } | null; clients?: { name?: string } | null };

async function internalFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  let session: { access_token: string } | null = null;
  try {
    session = (await supabase.auth.getSession()).data.session;
  } catch {
    session = null;
  }
  const headers = new Headers(init?.headers);
  if (session?.access_token) headers.set("Authorization", `Bearer ${session.access_token}`);
  return fetch(input, { ...init, headers });
}

const modules: Array<{ label: ModuleKey; icon: typeof LayoutDashboard }> = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Candidates", icon: Users },
  { label: "Clients", icon: Building2 },
  { label: "Vacancies", icon: BriefcaseBusiness },
  { label: "Submissions", icon: FileText },
  { label: "Interviews", icon: Activity },
  { label: "Agreements", icon: ShieldCheck },
  { label: "Invoices", icon: BriefcaseBusiness },
  { label: "CV Library", icon: FolderOpen },
  { label: "Activity", icon: Activity },
];

function InternalPortal() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    internalFetch("/api/team/session")
      .then((response) => response.json())
      .then((data) => setAuthenticated(data.authenticated === true))
      .catch(() => setAuthenticated(false))
      .finally(() => setCheckingSession(false));
  }, []);

  if (checkingSession) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
        Checking secure access…
      </div>
    );
  }

  return authenticated ? (
    <PortalWorkspace />
  ) : (
    <AccessGate onSuccess={() => setAuthenticated(true)} />
  );
}

function AccessGate({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleError, setGoogleError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/team/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        setError("Access could not be verified.");
        return;
      }
      onSuccess();
    } catch {
      setError("The portal is temporarily unavailable. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const continueWithGoogle = async () => {
    setGoogleError("");
    try {
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/internal` },
      });
      if (signInError) setGoogleError("Google Workspace sign-in is not configured yet.");
    } catch {
      setGoogleError("Google Workspace sign-in is not configured yet.");
    }
  };

  return (
    <section className="flex min-h-[70vh] items-center justify-center bg-surface px-4 py-16">
      <Card className="w-full max-w-md overflow-hidden shadow-elegant">
        <div className="bg-hero-navy px-7 py-8 text-white">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="mt-6 text-xs uppercase tracking-[0.2em] text-white/65">AcadHire internal</p>
          <h1 className="mt-2 text-2xl font-bold text-white">Recruitment workspace</h1>
          <p className="mt-2 text-sm text-white/75">
            Private access for the Director and recruitment team.
          </p>
        </div>
        <form onSubmit={submit} className="space-y-5 p-7">
          <div>
            <Label htmlFor="portal-password">Access password</Label>
            <Input
              id="portal-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2"
              autoFocus
            />
            {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
          </div>
          <Button
            type="submit"
            className="w-full bg-navy text-navy-foreground hover:bg-navy/90"
            disabled={submitting || password.length === 0}
          >
            {submitting ? "Checking…" : "Open internal portal"}
          </Button>
          <Button type="button" variant="outline" className="w-full" onClick={continueWithGoogle}>
            Continue with Google Workspace
          </Button>
          {googleError && <p className="text-center text-xs text-destructive">{googleError}</p>}
          <p className="text-center text-xs text-muted-foreground">
            Google Workspace sign-in is restricted to the approved AcadHire team accounts.
          </p>
        </form>
      </Card>
    </section>
  );
}

function PortalWorkspace() {
  const [activeModule, setActiveModule] = useState<ModuleKey>("Overview");
  const [query, setQuery] = useState("");
  const [clientFilter, setClientFilter] = useState("all");
  const [candidateFilter, setCandidateFilter] = useState("all");
  const [counts, setCounts] = useState<OverviewCounts | null>(null);
  const [databaseConfigured, setDatabaseConfigured] = useState(false);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [cvLinks, setCvLinks] = useState<Record<string, string>>({});
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [vacancies, setVacancies] = useState<VacancyRecord[]>([]);
  const [activity, setActivity] = useState<ActivityRecord[]>([]);
  const [pipeline, setPipeline] = useState<PipelineRecord[]>([]);
  const [applicationChoices, setApplicationChoices] = useState<PipelineRecord[]>([]);
  const [savingClient, setSavingClient] = useState<string | null>(null);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [draftClient, setDraftClient] = useState<ClientRecord | null>(null);
  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(null);
  const [draftCandidate, setDraftCandidate] = useState<CandidateRecord | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [savingEntry, setSavingEntry] = useState(false);
  const [newClient, setNewClient] = useState({ name: "", sector: "", city: "", salary_range: "" });
  const [newCandidate, setNewCandidate] = useState({ full_name: "", email: "", current_title: "", location: "", current_salary: "", expected_salary: "" });
  const [newVacancy, setNewVacancy] = useState({ title: "", department: "", location: "", employment_type: "", salary_range: "" });
  const [newApplication, setNewApplication] = useState<{ vacancy_id: string; candidate_id: string; notes: string; cv: File | null }>({ vacancy_id: "", candidate_id: "", notes: "", cv: null });
  const [newInterview, setNewInterview] = useState({ application_id: "", scheduled_at: "", round: "", interviewer: "" });
  const [newAgreement, setNewAgreement] = useState({ client_id: "", vacancy_id: "", agreement_type: "", notes: "" });
  const [newInvoice, setNewInvoice] = useState({ client_id: "", vacancy_id: "", invoice_number: "", amount: "", due_on: "" });
  const visibleClients = clientFilter === "all" ? clients : clients.filter((client) => client.status === clientFilter);
  const visibleCandidates = candidateFilter === "all" ? candidates : candidates.filter((candidate) => candidate.status === candidateFilter);

  useEffect(() => {
    internalFetch("/api/internal/overview")
      .then((response) => response.json())
      .then((data) => {
        setDatabaseConfigured(data.configured === true);
        setCounts(data.counts ?? null);
      })
      .catch(() => setDatabaseConfigured(false));
  }, []);

  useEffect(() => {
    if (activeModule !== "Candidates" && activeModule !== "CV Library") return;
    const search = query ? `?q=${encodeURIComponent(query)}` : "";
    internalFetch(`/api/internal/candidates${search}`)
      .then((response) => response.json())
      .then((data) => setCandidates(data.candidates ?? []))
      .catch(() => setCandidates([]));
  }, [activeModule, query]);

  useEffect(() => {
    if (activeModule !== "Vacancies") return;
    internalFetch(`/api/internal/vacancies${query ? `?q=${encodeURIComponent(query)}` : ""}`).then((response) => response.json()).then((data) => setVacancies(data.vacancies ?? [])).catch(() => setVacancies([]));
  }, [activeModule, query]);

  useEffect(() => {
    if (activeModule !== "Activity") return;
    internalFetch("/api/internal/activity").then((response) => response.json()).then((data) => setActivity(data.activity ?? [])).catch(() => setActivity([]));
  }, [activeModule]);

  useEffect(() => {
    const resource = activeModule === "Submissions" ? "applications" : activeModule.toLowerCase();
    if (!["applications", "interviews", "agreements", "invoices"].includes(resource)) return;
    internalFetch(`/api/internal/pipeline?resource=${resource}`).then((response) => response.json()).then((data) => setPipeline(data.items ?? [])).catch(() => setPipeline([]));
    if (activeModule === "Submissions") {
      if (!candidates.length) internalFetch("/api/internal/candidates").then((response) => response.json()).then((data) => setCandidates(data.candidates ?? []));
      if (!vacancies.length) internalFetch("/api/internal/vacancies").then((response) => response.json()).then((data) => setVacancies(data.vacancies ?? []));
    }
    if (activeModule === "Interviews") internalFetch("/api/internal/pipeline?resource=applications").then((response) => response.json()).then((data) => setApplicationChoices(data.items ?? []));
    if (["Agreements", "Invoices"].includes(activeModule)) {
      if (!clients.length) internalFetch("/api/internal/clients").then((response) => response.json()).then((data) => setClients(data.clients ?? []));
      if (!vacancies.length) internalFetch("/api/internal/vacancies").then((response) => response.json()).then((data) => setVacancies(data.vacancies ?? []));
    }
  }, [activeModule]);

  useEffect(() => {
    if (activeModule !== "Clients") return;
    internalFetch(`/api/internal/clients${query ? `?q=${encodeURIComponent(query)}` : ""}`)
      .then((response) => response.json()).then((data) => setClients((data.clients ?? []).sort((a: ClientRecord, b: ClientRecord) => Number(b.status === "active") - Number(a.status === "active")))).catch(() => setClients([]));
  }, [activeModule, query]);

  const openCv = async (documentId: string) => {
    const existing = cvLinks[documentId];
    if (existing) {
      window.open(existing, "_blank", "noopener,noreferrer");
      return;
    }
    const response = await internalFetch(
      `/api/internal/candidate-document?documentId=${encodeURIComponent(documentId)}`,
    );
    const data = await response.json();
    if (response.ok && data.url) {
      setCvLinks((links) => ({ ...links, [documentId]: data.url }));
      window.open(data.url, "_blank", "noopener,noreferrer");
    }
  };

  const saveClient = async (client: ClientRecord) => {
    setSavingClient(client.id);
    try {
      const response = await internalFetch("/api/internal/clients", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(client) });
      if (!response.ok) throw new Error("update failed");
      const data = await response.json();
      if (data.client) setClients((rows) => rows.map((row) => row.id === client.id ? data.client : row));
    } finally {
      setSavingClient(null);
    }
  };

  const beginClientEdit = (client: ClientRecord) => { setEditingClientId(client.id); setDraftClient({ ...client }); };
  const saveClientDetails = async () => { if (!draftClient) return; await saveClient(draftClient); setEditingClientId(null); setDraftClient(null); };
  const beginCandidateEdit = (candidate: CandidateRecord) => { setEditingCandidateId(candidate.id); setDraftCandidate({ ...candidate }); };
  const saveCandidateDetails = async () => {
    if (!draftCandidate) return;
    const response = await internalFetch("/api/internal/candidates", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draftCandidate) });
    if (!response.ok) return;
    const data = await response.json();
    if (data.candidate) setCandidates((rows) => rows.map((row) => row.id === draftCandidate.id ? data.candidate : row));
    setEditingCandidateId(null);
    setDraftCandidate(null);
  };

  const addEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingEntry(true);
    const isClient = activeModule === "Clients";
    try {
      const response = await internalFetch(isClient ? "/api/internal/clients" : "/api/internal/candidates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isClient ? newClient : newCandidate) });
      if (!response.ok) throw new Error("save failed");
      const data = await response.json();
      if (isClient) { setClients((rows) => [data.client, ...rows]); setNewClient({ name: "", sector: "", city: "", salary_range: "" }); }
      else { setCandidates((rows) => [data.candidate, ...rows]); setNewCandidate({ full_name: "", email: "", current_title: "", location: "", current_salary: "", expected_salary: "" }); }
      setShowAddForm(false);
    } finally { setSavingEntry(false); }
  };

  const addVacancy = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingEntry(true);
    try {
      const response = await internalFetch("/api/internal/vacancies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newVacancy) });
      if (!response.ok) throw new Error("save failed");
      const data = await response.json();
      setVacancies((rows) => [data.vacancy, ...rows]);
      setNewVacancy({ title: "", department: "", location: "", employment_type: "", salary_range: "" });
      setShowAddForm(false);
    } finally { setSavingEntry(false); }
  };

  const addApplication = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingEntry(true);
    try {
      const form = new FormData();
      form.set("resource", "applications");
      form.set("vacancy_id", newApplication.vacancy_id);
      form.set("candidate_id", newApplication.candidate_id);
      form.set("notes", newApplication.notes);
      form.set("stage", "identified");
      if (newApplication.cv) form.set("cv", newApplication.cv);
      const response = await internalFetch("/api/internal/pipeline", { method: "POST", body: form });
      if (!response.ok) throw new Error("save failed");
      const data = await response.json();
      setPipeline((rows) => [data.item, ...rows]);
      setNewApplication({ vacancy_id: "", candidate_id: "", notes: "", cv: null });
      setShowAddForm(false);
    } finally { setSavingEntry(false); }
  };

  const addPipelineRecord = async (event: React.FormEvent, resource: "interviews" | "agreements" | "invoices", payload: Record<string, unknown>) => {
    event.preventDefault();
    setSavingEntry(true);
    try {
      const response = await internalFetch("/api/internal/pipeline", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resource, ...payload }) });
      if (!response.ok) throw new Error("save failed");
      const data = await response.json();
      setPipeline((rows) => [data.item, ...rows]);
      setShowAddForm(false);
    } finally { setSavingEntry(false); }
  };

  const stats = [
    {
      label: "Candidates",
      value: counts ? String(counts.candidates) : "—",
      note: databaseConfigured ? "Live Supabase records" : "Migration pending",
    },
    {
      label: "Vacancies",
      value: counts ? String(counts.vacancies) : "—",
      note: databaseConfigured ? "Live Supabase records" : "Migration pending",
    },
    {
      label: "Enquiries",
      value: counts ? String(counts.enquiries) : "—",
      note: databaseConfigured ? "Website and Gmail review queue" : "Migration pending",
    },
    {
      label: "CVs stored",
      value: counts ? String(counts.candidate_documents) : "—",
      note: databaseConfigured ? "Private document records" : "Migration pending",
    },
    {
      label: "Submissions",
      value: counts ? String(counts.applications ?? 0) : "—",
      note: databaseConfigured ? "Candidate-to-vacancy pipeline" : "Migration pending",
    },
    {
      label: "Interviews",
      value: counts ? String(counts.interviews ?? 0) : "—",
      note: databaseConfigured ? "Scheduled and completed rounds" : "Migration pending",
    },
    {
      label: "Activity events",
      value: counts ? String(counts.activity_log ?? 0) : "—",
      note: databaseConfigured ? "Recent team history" : "Migration pending",
    },
  ];

  const logout = async () => {
    await internalFetch("/api/team/logout", { method: "POST" });
    try {
      await supabase.auth.signOut();
    } catch {
      // The cookie logout already completed.
    }
    window.location.reload();
  };

  return (
    <section className="min-h-[calc(100vh-8rem)] bg-surface py-8 md:py-12">
      <style>{`
        section table { width: 100% !important; min-width: 0 !important; table-layout: fixed; }
        section th, section td { overflow-wrap: anywhere; word-break: break-word; }
        section table th:nth-child(7), section table td:nth-child(7), section table th:nth-child(8), section table td:nth-child(8) { display: none; }
      `}</style>
      <div className="container-prose">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-teal">AcadHire internal</p>
            <h1 className="mt-2 text-3xl font-bold md:text-4xl">Recruitment workspace</h1>
            <p className="mt-2 max-w-2xl text-sm text-body">
              One place for candidate records, clients, vacancies, CVs, submissions, interviews,
              agreements, invoices, and team activity.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-3 py-1.5 text-xs font-medium text-teal">
              <ShieldCheck className="h-3.5 w-3.5" /> Internal access
            </span>
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut className="h-3.5 w-3.5" /> Log out
            </Button>
          </div>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <Card key={stat.label} className="p-5">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="mt-3 text-3xl font-bold text-foreground">{stat.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{stat.note}</p>
            </Card>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[220px_1fr]">
          <Card className="h-fit p-2">
            <nav aria-label="Portal modules" className="space-y-1">
              {modules.map(({ label, icon: Icon }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setActiveModule(label)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${activeModule === label ? "bg-navy text-navy-foreground" : "text-body hover:bg-accent hover:text-accent-foreground"}`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                  <ChevronRight
                    className={`ml-auto h-3.5 w-3.5 ${activeModule === label ? "opacity-80" : "opacity-0"}`}
                  />
                </button>
              ))}
            </nav>
          </Card>

          <div className="space-y-6">
            <Card className="p-5 md:p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-xl font-bold">{activeModule}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {activeModule === "Overview"
                      ? "Live recruitment pipeline summary from the central AcadHire database."
                      : activeModule === "Clients"
                        ? "Click a client name to edit details; stage changes save immediately."
                        : activeModule === "Candidates"
                          ? "Search candidate records, salary expectations, locations, and linked CVs."
                          : activeModule === "CV Library"
                            ? "Private CV files are linked from AcadHire Drive and searchable here."
                            : activeModule === "Activity"
                              ? "A chronological audit trail of portal changes and recruitment events."
                              : "Manage live recruitment records in one connected workspace."}
                  </p>
                </div>
                <div className="flex w-full gap-2 md:w-auto">
                <div className="relative w-full md:w-64">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={`Search ${activeModule.toLowerCase()}…`}
                    className="pl-9"
                  />
                </div>
                {["Clients", "Candidates", "Vacancies", "Submissions", "Interviews", "Agreements", "Invoices"].includes(activeModule) && <Button size="sm" onClick={() => setShowAddForm((value) => !value)}>{showAddForm ? "Close" : `Add ${activeModule === "Clients" ? "client" : activeModule === "Candidates" ? "candidate" : activeModule === "Vacancies" ? "vacancy" : activeModule === "Submissions" ? "submission" : activeModule.slice(0, -1).toLowerCase()}`}</Button>}
                {activeModule === "Clients" && <select aria-label="Filter clients by stage" value={clientFilter} onChange={(event) => setClientFilter(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="all">All client stages</option><option value="active">Active</option><option value="prospect">Prospects</option><option value="paused">Paused</option><option value="not_converted">Not converted leads</option><option value="closed">Closed</option></select>}
                {activeModule === "Candidates" && <select aria-label="Filter candidates by status" value={candidateFilter} onChange={(event) => setCandidateFilter(event.target.value)} className="h-9 rounded-md border border-input bg-background px-2 text-sm"><option value="all">All candidate statuses</option><option value="new">New</option><option value="screening">Screening</option><option value="active">Active</option><option value="placed">Placed</option><option value="on_hold">On hold</option><option value="inactive">Inactive</option></select>}
                </div>
              </div>
            </Card>
            {showAddForm && activeModule === "Vacancies" && <Card className="border-teal/30 bg-teal/[0.03] p-4"><form onSubmit={addVacancy} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><Input required placeholder="Role title" value={newVacancy.title} onChange={(e) => setNewVacancy({ ...newVacancy, title: e.target.value })} /><Input placeholder="Department" value={newVacancy.department} onChange={(e) => setNewVacancy({ ...newVacancy, department: e.target.value })} /><Input placeholder="Location" value={newVacancy.location} onChange={(e) => setNewVacancy({ ...newVacancy, location: e.target.value })} /><Input placeholder="Employment type" value={newVacancy.employment_type} onChange={(e) => setNewVacancy({ ...newVacancy, employment_type: e.target.value })} /><Input placeholder="Salary range" value={newVacancy.salary_range} onChange={(e) => setNewVacancy({ ...newVacancy, salary_range: e.target.value })} /><div className="sm:col-span-2 lg:col-span-5"><Button type="submit" size="sm" disabled={savingEntry}>{savingEntry ? "Saving…" : "Save vacancy"}</Button></div></form></Card>}
            {showAddForm && activeModule === "Submissions" && <Card className="border-teal/30 bg-teal/[0.03] p-4"><form onSubmit={addApplication} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><select required aria-label="Select vacancy" value={newApplication.vacancy_id} onChange={(e) => setNewApplication({ ...newApplication, vacancy_id: e.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select vacancy</option>{vacancies.map((vacancy) => <option key={vacancy.id} value={vacancy.id}>{vacancy.title}</option>)}</select><select required aria-label="Select candidate" value={newApplication.candidate_id} onChange={(e) => setNewApplication({ ...newApplication, candidate_id: e.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select candidate</option>{candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.full_name}</option>)}</select><Input placeholder="Notes" value={newApplication.notes} onChange={(e) => setNewApplication({ ...newApplication, notes: e.target.value })} /><Input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" aria-label="Candidate CV (optional)" onChange={(e) => setNewApplication({ ...newApplication, cv: e.target.files?.[0] ?? null })} /><div className="sm:col-span-2 lg:col-span-4"><p className="mb-2 text-xs text-muted-foreground">Optional CV attachment: PDF or Word document, up to 10 MB.</p><Button type="submit" size="sm" disabled={savingEntry}>{savingEntry ? "Saving…" : "Save submission"}</Button></div></form></Card>}
            {showAddForm && activeModule === "Interviews" && <Card className="border-teal/30 bg-teal/[0.03] p-4"><form onSubmit={(event) => addPipelineRecord(event, "interviews", { ...newInterview, scheduled_at: newInterview.scheduled_at ? new Date(newInterview.scheduled_at).toISOString() : null, status: "scheduled" })} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><select required aria-label="Select submission" value={newInterview.application_id} onChange={(e) => setNewInterview({ ...newInterview, application_id: e.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select submission</option>{applicationChoices.map((item) => <option key={item.id} value={item.id}>{item.candidates?.full_name || "Candidate"} — {item.vacancies?.title || "Role"}</option>)}</select><Input type="datetime-local" required aria-label="Interview date" value={newInterview.scheduled_at} onChange={(e) => setNewInterview({ ...newInterview, scheduled_at: e.target.value })} /><Input placeholder="Round" value={newInterview.round} onChange={(e) => setNewInterview({ ...newInterview, round: e.target.value })} /><Input placeholder="Interviewer" value={newInterview.interviewer} onChange={(e) => setNewInterview({ ...newInterview, interviewer: e.target.value })} /><div className="sm:col-span-2 lg:col-span-4"><Button type="submit" size="sm" disabled={savingEntry}>{savingEntry ? "Saving…" : "Save interview"}</Button></div></form></Card>}
            {showAddForm && activeModule === "Agreements" && <Card className="border-teal/30 bg-teal/[0.03] p-4"><form onSubmit={(event) => addPipelineRecord(event, "agreements", { ...newAgreement, status: "draft", client_id: newAgreement.client_id || null, vacancy_id: newAgreement.vacancy_id || null })} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><select required aria-label="Select agreement client" value={newAgreement.client_id} onChange={(e) => setNewAgreement({ ...newAgreement, client_id: e.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select><select aria-label="Select agreement vacancy" value={newAgreement.vacancy_id} onChange={(e) => setNewAgreement({ ...newAgreement, vacancy_id: e.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select vacancy (optional)</option>{vacancies.map((vacancy) => <option key={vacancy.id} value={vacancy.id}>{vacancy.title}</option>)}</select><Input required placeholder="Agreement type" value={newAgreement.agreement_type} onChange={(e) => setNewAgreement({ ...newAgreement, agreement_type: e.target.value })} /><Input placeholder="Notes" value={newAgreement.notes} onChange={(e) => setNewAgreement({ ...newAgreement, notes: e.target.value })} /><div className="sm:col-span-2 lg:col-span-4"><Button type="submit" size="sm" disabled={savingEntry}>{savingEntry ? "Saving…" : "Save agreement"}</Button></div></form></Card>}
            {showAddForm && activeModule === "Invoices" && <Card className="border-teal/30 bg-teal/[0.03] p-4"><form onSubmit={(event) => addPipelineRecord(event, "invoices", { ...newInvoice, amount: newInvoice.amount ? Number(newInvoice.amount) : null, client_id: newInvoice.client_id, vacancy_id: newInvoice.vacancy_id || null, status: "draft" })} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><select required aria-label="Select invoice client" value={newInvoice.client_id} onChange={(e) => setNewInvoice({ ...newInvoice, client_id: e.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select><select aria-label="Select invoice vacancy" value={newInvoice.vacancy_id} onChange={(e) => setNewInvoice({ ...newInvoice, vacancy_id: e.target.value })} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">Select vacancy (optional)</option>{vacancies.map((vacancy) => <option key={vacancy.id} value={vacancy.id}>{vacancy.title}</option>)}</select><Input placeholder="Invoice number" value={newInvoice.invoice_number} onChange={(e) => setNewInvoice({ ...newInvoice, invoice_number: e.target.value })} /><Input type="number" placeholder="Amount" value={newInvoice.amount} onChange={(e) => setNewInvoice({ ...newInvoice, amount: e.target.value })} /><Input type="date" required aria-label="Due date" value={newInvoice.due_on} onChange={(e) => setNewInvoice({ ...newInvoice, due_on: e.target.value })} /><div className="sm:col-span-2 lg:col-span-5"><Button type="submit" size="sm" disabled={savingEntry}>{savingEntry ? "Saving…" : "Save invoice"}</Button></div></form></Card>}
            {showAddForm && (activeModule === "Clients" || activeModule === "Candidates") && <Card className="border-teal/30 bg-teal/[0.03] p-4"><form onSubmit={addEntry} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{activeModule === "Clients" ? <><Input required placeholder="Client name" value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} /><Input placeholder="Sector" value={newClient.sector} onChange={(e) => setNewClient({ ...newClient, sector: e.target.value })} /><Input placeholder="Location" value={newClient.city} onChange={(e) => setNewClient({ ...newClient, city: e.target.value })} /><Input placeholder="Salary range" value={newClient.salary_range} onChange={(e) => setNewClient({ ...newClient, salary_range: e.target.value })} /></> : <><Input required placeholder="Candidate name" value={newCandidate.full_name} onChange={(e) => setNewCandidate({ ...newCandidate, full_name: e.target.value })} /><Input placeholder="Email" type="email" value={newCandidate.email} onChange={(e) => setNewCandidate({ ...newCandidate, email: e.target.value })} /><Input placeholder="Role / title" value={newCandidate.current_title} onChange={(e) => setNewCandidate({ ...newCandidate, current_title: e.target.value })} /><Input placeholder="Location" value={newCandidate.location} onChange={(e) => setNewCandidate({ ...newCandidate, location: e.target.value })} /><Input placeholder="Current salary" value={newCandidate.current_salary} onChange={(e) => setNewCandidate({ ...newCandidate, current_salary: e.target.value })} /><Input placeholder="Expected salary" value={newCandidate.expected_salary} onChange={(e) => setNewCandidate({ ...newCandidate, expected_salary: e.target.value })} /></>}<div className="sm:col-span-2 lg:col-span-4"><Button type="submit" size="sm" disabled={savingEntry}>{savingEntry ? "Saving…" : `Save ${activeModule === "Clients" ? "client" : "candidate"}`}</Button></div></form></Card>}
            {activeModule === "Clients" && visibleClients.length > 0 ? (
              <Card className="max-h-[calc(100vh-18rem)] overflow-auto [&_table]:w-full [&_table]:min-w-0 [&_table]:table-fixed [&_table]:text-xs [&_th]:break-words [&_td]:break-words [&_th]:px-2 [&_td]:px-2 [&_th]:py-2 [&_td]:py-2">
                <table className="w-full min-w-[1040px] text-left text-sm"><thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3">Client</th><th className="px-5 py-3">Sector</th><th className="px-5 py-3">Location</th><th className="px-5 py-3">Salary range</th><th className="px-5 py-3">Status / stage</th></tr></thead><tbody className="divide-y">{visibleClients.map((client) => { const isEditing = editingClientId === client.id && draftClient?.id === client.id; return <tr key={client.id} className="hover:bg-muted/30"><td className="px-5 py-4 font-semibold">{isEditing ? <div className="space-y-2"><Input value={draftClient.name} onChange={(event) => setDraftClient({ ...draftClient, name: event.target.value })} /><Button size="sm" onClick={() => void saveClientDetails()} disabled={savingClient === client.id}>Save</Button></div> : <button type="button" className="text-left hover:text-teal" onClick={() => beginClientEdit(client)} title="Edit client">{client.name}</button>}</td><td className="px-5 py-4">{isEditing ? <Input value={draftClient.sector || ""} onChange={(event) => setDraftClient({ ...draftClient, sector: event.target.value })} /> : client.sector || "Not classified"}</td><td className="px-5 py-4">{isEditing ? <Input value={draftClient.city || ""} onChange={(event) => setDraftClient({ ...draftClient, city: event.target.value })} /> : client.city || "—"}</td><td className="px-5 py-4">{isEditing ? <Input value={draftClient.salary_range || ""} onChange={(event) => setDraftClient({ ...draftClient, salary_range: event.target.value })} /> : client.salary_range || "—"}</td><td className="px-5 py-4"><select aria-label={`Stage for ${client.name}`} value={client.status} onChange={(event) => { const updatedClient = { ...client, status: event.target.value }; setClients((rows) => rows.map((row) => row.id === client.id ? updatedClient : row)); void saveClient(updatedClient); }} disabled={savingClient === client.id} className={`h-9 w-full rounded-md border px-2 text-xs font-medium ${client.status === "active" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : client.status === "not_converted" ? "border-violet-300 bg-violet-50 text-violet-800" : client.status === "paused" ? "border-slate-300 bg-slate-50 text-slate-700" : client.status === "closed" ? "border-rose-300 bg-rose-50 text-rose-800" : "border-amber-300 bg-amber-50 text-amber-800"}`}><option value="prospect">Prospect</option><option value="active">Active</option><option value="paused">Paused</option><option value="not_converted">Not converted</option><option value="closed">Closed</option></select></td></tr>; })}</tbody></table>
              </Card>
            ) : activeModule === "Vacancies" && vacancies.length > 0 ? (
              <Card className="max-h-[calc(100vh-18rem)] overflow-auto [&_table]:w-full [&_table]:min-w-0 [&_table]:table-fixed [&_th]:break-words [&_td]:break-words [&_th]:px-2 [&_td]:px-2 [&_th]:py-2 [&_td]:py-2">
                <table className="w-full text-left text-sm"><thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground"><tr><th>Role</th><th>Client</th><th>Location</th><th>Salary</th><th>Status</th></tr></thead><tbody className="divide-y">{vacancies.map((vacancy) => <tr key={vacancy.id}><td className="font-semibold">{vacancy.title}<span className="block text-xs font-normal text-muted-foreground">{vacancy.department || vacancy.employment_type || "Role details pending"}</span></td><td>{vacancy.clients?.name || "Unassigned"}</td><td>{vacancy.location || "—"}</td><td>{vacancy.salary_range || "—"}</td><td><select aria-label={`Status for ${vacancy.title}`} value={vacancy.status} onChange={async (event) => { const status = event.target.value; setVacancies((rows) => rows.map((row) => row.id === vacancy.id ? { ...row, status } : row)); await internalFetch("/api/internal/vacancies", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: vacancy.id, status, priority: vacancy.priority }) }); }} className="h-9 rounded-md border bg-background px-2 text-xs"><option value="draft">Draft</option><option value="open">Open</option><option value="on_hold">On hold</option><option value="closed">Closed</option><option value="filled">Filled</option></select></td></tr>)}</tbody></table>
              </Card>
            ) : activeModule === "Activity" && activity.length > 0 ? (
              <Card className="overflow-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground"><tr><th>Date</th><th>Area</th><th>Action</th><th>Details</th></tr></thead><tbody className="divide-y">{activity.map((item) => <tr key={item.id}><td>{new Date(item.created_at).toLocaleString("en-IN")}</td><td className="capitalize">{item.entity_type}</td><td>{item.action.replaceAll("_", " ")}</td><td>{item.details ? Object.entries(item.details).map(([key, value]) => `${key}: ${value}`).join(" · ") : "—"}</td></tr>)}</tbody></table></Card>
            ) : ["Submissions", "Interviews", "Agreements", "Invoices"].includes(activeModule) && pipeline.length > 0 ? (
              <Card className="overflow-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground"><tr>{activeModule === "Submissions" ? <><th>Candidate</th><th>Role</th><th>Client</th><th>Stage</th><th>Submitted</th></> : activeModule === "Interviews" ? <><th>Candidate</th><th>Role</th><th>Date</th><th>Interviewer</th><th>Status</th></> : activeModule === "Agreements" ? <><th>Agreement</th><th>Client</th><th>Role</th><th>Status</th><th>Signed</th></> : <><th>Invoice</th><th>Client</th><th>Amount</th><th>Due</th><th>Status</th></>}</tr></thead><tbody className="divide-y">{pipeline.map((item) => <tr key={item.id}>{activeModule === "Submissions" ? <><td>{item.candidates?.full_name || "—"}</td><td>{item.vacancies?.title || "—"}</td><td>{item.vacancies?.clients?.name || "—"}</td><td><select aria-label="Submission stage" value={item.stage} onChange={async (event) => { const stage = event.target.value; setPipeline((rows) => rows.map((row) => row.id === item.id ? { ...row, stage } : row)); await internalFetch("/api/internal/pipeline", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ resource: "applications", id: item.id, status: stage }) }); }} className="h-8 rounded-md border bg-background px-2 text-xs"><option value="identified">Identified</option><option value="screening">Screening</option><option value="submitted">Submitted</option><option value="shortlisted">Shortlisted</option><option value="interview">Interview</option><option value="offer">Offer</option><option value="joined">Joined</option><option value="rejected">Rejected</option><option value="withdrawn">Withdrawn</option></select></td><td>{item.submitted_at ? new Date(item.submitted_at).toLocaleDateString("en-IN") : "—"}</td></> : activeModule === "Interviews" ? <><td>{item.applications?.candidates?.full_name || "—"}</td><td>{item.applications?.vacancies?.title || "—"}</td><td>{item.scheduled_at ? new Date(item.scheduled_at).toLocaleString("en-IN") : "Not scheduled"}</td><td>{item.interviewer || "—"}</td><td>{item.status || "—"}</td></> : activeModule === "Agreements" ? <><td>{item.agreement_type}</td><td>{item.clients?.name || "—"}</td><td>{item.vacancies?.title || "—"}</td><td>{item.status}</td><td>{item.signed_at ? new Date(item.signed_at).toLocaleDateString("en-IN") : "—"}</td></> : <><td>{item.invoice_number || "Unnumbered"}</td><td>{item.clients?.name || "—"}</td><td>{item.amount != null ? `${item.currency || "INR"} ${item.amount}` : "—"}</td><td>{item.due_on || "—"}</td><td>{item.status}</td></>}</tr>)}</tbody></table></Card>
            ) : visibleCandidates.length > 0 &&
            (activeModule === "Candidates" || activeModule === "CV Library") ? (
              <Card className="max-h-[calc(100vh-18rem)] overflow-auto [&_table]:w-full [&_table]:min-w-0 [&_table]:table-fixed [&_table]:text-xs [&_th]:break-words [&_td]:break-words [&_th]:px-2 [&_td]:px-2 [&_th]:py-2 [&_td]:py-2">
                <div className="overflow-auto"><table className="w-full min-w-[1400px] text-left text-sm"><thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-5 py-3">Candidate</th><th className="px-5 py-3">Role / organisation</th><th className="px-5 py-3">Experience</th><th className="px-5 py-3">Location / preference</th><th className="px-5 py-3">Current salary</th><th className="px-5 py-3">Expected salary</th><th className="px-5 py-3">CV sent</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">CV</th></tr></thead><tbody className="divide-y">
                  {visibleCandidates.map((candidate) => (
                    <tr
                      key={candidate.id}
                      className="hover:bg-muted/30"
                    >
                      {editingCandidateId === candidate.id && draftCandidate ? <>
                        <td className="px-5 py-4 font-semibold"><div className="space-y-2"><Input value={draftCandidate.full_name} onChange={(event) => setDraftCandidate({ ...draftCandidate, full_name: event.target.value })} /><Button size="sm" onClick={() => void saveCandidateDetails()}>Save</Button></div></td>
                        <td className="px-5 py-4"><Input value={draftCandidate.current_title || ""} onChange={(event) => setDraftCandidate({ ...draftCandidate, current_title: event.target.value })} /></td><td className="px-5 py-4">{candidate.experience || "—"}</td><td className="px-5 py-4"><Input value={draftCandidate.location || ""} onChange={(event) => setDraftCandidate({ ...draftCandidate, location: event.target.value })} /></td><td className="px-5 py-4"><Input value={draftCandidate.current_salary || ""} onChange={(event) => setDraftCandidate({ ...draftCandidate, current_salary: event.target.value })} /></td><td className="px-5 py-4"><Input value={draftCandidate.expected_salary || ""} onChange={(event) => setDraftCandidate({ ...draftCandidate, expected_salary: event.target.value })} /></td>
                      </> : <>
                        <td className="px-5 py-4 font-semibold"><button type="button" className="text-left hover:text-teal" onClick={() => beginCandidateEdit(candidate)} title="Edit candidate">{candidate.full_name}</button></td><td className="px-5 py-4">{candidate.current_title || "—"}<br /><span className="text-xs text-muted-foreground">{candidate.current_organisation || "Organisation not added"}</span></td><td className="px-5 py-4">{candidate.experience || "—"}</td><td className="px-5 py-4">{candidate.location || "—"}<br /><span className="text-xs text-muted-foreground">Pref: {candidate.preferred_locations || "—"}</span></td><td className="px-5 py-4">{candidate.current_salary || "—"}</td><td className="px-5 py-4">{candidate.expected_salary || "—"}</td>
                      </>}
                      <td className="px-5 py-4">{candidate.cv_sent_at ? new Date(candidate.cv_sent_at).toLocaleDateString("en-IN") : "Not recorded"}</td><td className="px-5 py-4"><span className="rounded-full bg-teal/10 px-2.5 py-1 text-xs text-teal">{candidate.status}</span></td><td className="px-5 py-4">
                        {candidate.candidate_documents?.[0] && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openCv(candidate.candidate_documents![0].id)}
                          >
                            Open CV
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody></table></div>
              </Card>
            ) : (
              <Card className="border-dashed p-8 text-center md:p-12">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal/10 text-teal">
                  {activeModule === "Candidates" || activeModule === "Clients" ? (
                    <Users className="h-5 w-5" />
                  ) : activeModule === "CV Library" ? (
                    <FileText className="h-5 w-5" />
                  ) : (
                    <BriefcaseBusiness className="h-5 w-5" />
                  )}
                </div>
                <h3 className="mt-5 text-lg font-bold">
                  {query
                    ? `No ${activeModule.toLowerCase()} match yet`
                    : `${activeModule} is ready for data`}
                </h3>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-body">
                  {activeModule === "Overview"
                    ? "Use the modules on the left to manage live clients, candidates, vacancies, CVs, and recruitment workflow records."
                    : `No ${activeModule.toLowerCase()} records match the current view. Use Add or adjust the search and filter controls.`}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-muted px-3 py-1.5">
                    Database schema prepared
                  </span>
                  <span className="rounded-full bg-muted px-3 py-1.5">CV metadata supported</span>
                  <span className="rounded-full bg-muted px-3 py-1.5">Sheets retained</span>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
