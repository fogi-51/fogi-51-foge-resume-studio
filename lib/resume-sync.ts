export type ResumeSyncDraft = {
  id: string;
  name: string;
  role: string;
  updated: string;
  template: string;
  data?: Record<string, unknown>;
  sectionOrder?: string[];
  hiddenSections?: string[];
};

export type ResumeUpsertRow = {
  id: string;
  user_id: string;
  name: string;
  target_role: string;
  template: string;
  data: Record<string, unknown>;
  section_order: string[];
  hidden_sections: string[];
};

const DEFAULT_SECTION_ORDER = ["summary", "experience", "education", "skills"];

/** Convert device drafts into rows accepted by the account-owned resumes table. */
export function toResumeUpsertRows(drafts: ResumeSyncDraft[], userId: string): ResumeUpsertRow[] {
  return drafts.map((draft) => ({
    id: draft.id,
    user_id: userId,
    name: draft.name || "Untitled resume",
    target_role: draft.role || "",
    template: draft.template || "atlas",
    data: draft.data || {},
    section_order: draft.sectionOrder || DEFAULT_SECTION_ORDER,
    hidden_sections: draft.hiddenSections || [],
  }));
}

/** Cloud records take precedence when the same resume exists in both stores. */
export function mergeCloudAndLocalResumes<T extends { id: string }>(cloud: T[], local: T[]): T[] {
  const cloudIds = new Set(cloud.map((resume) => resume.id));
  return [...cloud, ...local.filter((resume) => !cloudIds.has(resume.id))];
}
