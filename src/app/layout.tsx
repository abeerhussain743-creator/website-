import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Aether — AI Email",
  description:
    "Premium AI email platform for campaigns, inbox, pipeline, deliverability, and governed outreach.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
