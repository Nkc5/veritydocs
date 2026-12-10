import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "VerityDocs — Evidence-first document AI",
  description: "Ask questions. See the evidence."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
