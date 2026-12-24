import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// Seção 3.1: display para títulos e placares, mono para dados, sans para corpo.
const fonteDisplay = Space_Grotesk({
  variable: "--fonte-display",
  subsets: ["latin"],
});

const fonteMono = JetBrains_Mono({
  variable: "--fonte-mono",
  subsets: ["latin"],
});

const fonteSans = Plus_Jakarta_Sans({
  variable: "--fonte-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tactical Hub // CS2",
  description: "Estatística e balanceamento de times para a liga interna de CS2.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // As variáveis ficam no <html> porque o @theme as resolve em :root; no <body> as fontes não eram aplicadas.
    <html lang="pt-BR" className={`${fonteDisplay.variable} ${fonteMono.variable} ${fonteSans.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
