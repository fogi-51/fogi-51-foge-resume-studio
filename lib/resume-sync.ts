export type ResumeSyncDraft = {
  id: string;
  name: string;
  role: string;
  updated: string;
  template: string;
  data?: Record<string, unknown>;
  sectionOrder?: string[];
  hiddenSections?: string[];
  ownerId?: string | null;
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

/** Keep browser drafts isolated by account. Untagged legacy drafts remain guest-only. */
export function getVisibleLocalResumes<T extends { ownerId?: string | null }>(drafts: T[], userId: string | null): T[] {
  return drafts.filter((draft) => userId ? draft.ownerId === userId : draft.ownerId === null || draft.ownerId === undefined);
}

/** Update one local draft without discarding drafts belonging to other accounts. */
export function upsertLocalResume<T extends { id: string }>(drafts: T[], next: T): T[] {
  return [next, ...drafts.filter((draft) => draft.id !== next.id)];
}

/** Remove one local draft while preserving every other account's records. */
export function removeLocalResume<T extends { id: string }>(drafts: T[], id: string): T[] {
  return drafts.filter((draft) => draft.id !== id);
}
