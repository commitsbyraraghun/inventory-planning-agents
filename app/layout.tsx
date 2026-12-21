import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const overpass = Overpass({ subsets: ["latin"], variable: "--font-sign", display: "swap" });

const LINKEDIN = "https://www.linkedin.com/in/raghunathanrahul117";

export const metadata: Metadata = {
  title: "Agentic Inventory Planning",
  description: "Four AI agents, a coordinator in code and a person who decides. A working demo on Microsoft's MicroHack data, by Rahul Raghunathan.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={overpass.variable}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="sign-band">
          <Link href="/" className="brand">
            <span className="roundel" aria-hidden="true" />
            Agentic Inventory Planning
          </Link>
          <nav aria-label="Main">
            <Link href="/">The line</Link>
            <Link href="/how-it-works">How it works</Link>
            <a href={LINKEDIN} className="by" target="_blank" rel="noreferrer">
              Built by Rahul Raghunathan
            </a>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <p>
            Built by <a href={LINKEDIN} target="_blank" rel="noreferrer">Rahul Raghunathan</a>, with AI assistance.
            The design decisions and planning rules are his.
          </p>
          <p>
            Zava is a fictional retailer, and the data comes from Microsoft&apos;s Agentic Inventory Planning MicroHack (MIT licence).
            Every action is simulated: nothing is really moved or ordered.
          </p>
        </footer>
      </body>
    </html>
  );
}
