import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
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

// A friendly, rounded font that still reads cleanly at small sizes.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
        <footer className="mt-8 border-t border-berry-100 bg-white">
          <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-1 px-4 py-6 text-sm text-stone-600 sm:flex-row sm:px-6">
            <p className="flex items-center gap-2 font-semibold text-berry-700">
              <span aria-hidden className="size-2 rounded-full bg-berry-400" />
              Made for MIS325
            </p>
            <p>Roommate Receipts · no real payments are processed</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
