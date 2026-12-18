import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agentic Inventory Planning",
  description: "Four AI agents, one coordinator and a human approval gate, on Microsoft's MicroHack data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="brand">Agentic Inventory Planning</Link>
          <nav aria-label="Main">
            <Link href="/">Workflow</Link>
            <Link href="/how-it-works">How it works</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          Fictional company and data from Microsoft&apos;s MicroHack lab (MIT licence). Built by Rahul Raghunathan with AI assistance. No real orders are placed.
        </footer>
      </body>
    </html>
  );
}
