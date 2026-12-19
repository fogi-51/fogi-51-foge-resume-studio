import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FOGE Resume Studio | Build a career that moves forward",
  description: "Create polished, ATS-friendly resumes and manage your career journey with FOGE Resume Studio.",
  applicationName: "FOGE Resume Studio",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}