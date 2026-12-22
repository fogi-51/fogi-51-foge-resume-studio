export type ResumeTemplate = {
  id: string; name: string; category: string; description: string; accent: string; featured?: boolean;
};
export const templates: ResumeTemplate[] = [
  { id: "atlas", name: "Atlas", category: "Professional", description: "A confident, clean layout built for modern teams.", accent: "#147d78", featured: true },
  { id: "meridian", name: "Meridian", category: "Executive", description: "A refined format for leadership and senior roles.", accent: "#263b59" },
  { id: "vertex", name: "Vertex", category: "Technical", description: "Skills and projects take the spotlight.", accent: "#6554a4", featured: true },
  { id: "folio", name: "Folio", category: "Modern", description: "Contemporary typography with a strong visual rhythm.", accent: "#b56b3e" },
  { id: "mono", name: "Mono", category: "Minimal", description: "A distraction-free, ATS-conscious classic.", accent: "#414b58" },
  { id: "column", name: "Column", category: "Creative", description: "A balanced sidebar for creative professionals.", accent: "#2875a7" },
  { id: "nova", name: "Nova", category: "Modern", description: "A bold editorial header with crisp, modular sections.", accent: "#5b5bd6", featured: true },
  { id: "horizon", name: "Horizon", category: "Professional", description: "A calm, spacious layout with a modern teal identity.", accent: "#087f8c", featured: true },
  { id: "slate", name: "Slate", category: "Executive", description: "A premium monochrome design for experienced specialists.", accent: "#344256" }
];