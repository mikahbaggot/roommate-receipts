import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Roommate Receipts",
    template: "%s · Roommate Receipts",
  },
  description:
    "Track shared bills and household purchases with your roommates, and see whose turn it is to buy next.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-stone-200 bg-white/60">
          <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-1 px-4 py-5 text-sm text-stone-500 sm:flex-row sm:px-6">
            <p className="font-medium text-sage-700">Made for MIS325</p>
            <p>Roommate Receipts · no real payments are processed</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
