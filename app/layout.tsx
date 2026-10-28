import type { Metadata } from "next";
import { Anton, Playfair_Display, Special_Elite } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const anton = Anton({ variable: "--font-anton", subsets: ["latin"], weight: "400" });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], style: "italic", weight: "900" });
const elite = Special_Elite({ variable: "--font-elite", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "The Ledger: shared trip expenses",
  description: "Track shared expenses, balances and settlements for a trip.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anton.variable} ${playfair.variable} ${elite.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster position="bottom-right" toastOptions={{ style: { borderRadius: 0, border: "2px solid #0a0a0a", background: "#fbf8ee", fontFamily: "var(--f-t)" } }} />
      </body>
    </html>
  );
}
