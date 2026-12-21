import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Athletics desk", template: "%s · Athletics desk" },
  description: "Meetings, records, and team points for athletics officials.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
