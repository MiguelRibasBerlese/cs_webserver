import type { Metadata, Viewport } from "next";
import { Saira } from "next/font/google";
import "./globals.css";

// Uma família só: a largura variável vai do placar condensado ao texto corrido.
const saira = Saira({ variable: "--fonte-saira", subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: "LAN 3664 do Abacaxi",
  description: "Placar ao vivo, MVP e ranking da LAN de CS2 do 3664 do Abacaxi.",
};
export const viewport: Viewport = { themeColor: "#0b0a09" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={saira.variable}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
