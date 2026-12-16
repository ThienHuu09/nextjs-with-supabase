import { Instagram } from "lucide-react";
import { AnonymousFeedbackForm } from "@/components/site/AnonymousFeedbackForm";

export function Footer() {
  return (
    <footer className="border-t border-[var(--brand-line)] pb-28 pt-10 text-sm text-[var(--brand-mu)] sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div>
            <span className="font-display font-bold text-white">
              3D&amp;Slide Studio
            </span>{" "}
            · © 2026 · Slide, Poster &amp; Bản vẽ CAD 3D
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <a
              href="https://instagram.com/_za.khens"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-4 py-1.5 font-semibold text-[var(--brand-a4)] transition-colors hover:border-[var(--brand-a4)] hover:text-white"
            >
              <Instagram className="h-4 w-4" />
              <span>Instagram @_za.khens</span>
            </a>
          </div>
        </div>
        <div className="mt-8 border-t border-[var(--brand-line)] pt-8">
          <AnonymousFeedbackForm idPrefix="footer" />
        </div>
      </div>
    </footer>
  );
}
