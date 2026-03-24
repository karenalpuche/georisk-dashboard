import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GeoRisk Terminal | Geopolitical Risk Intelligence",
  description: "Real-time geopolitical risk scoring and monitoring platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
