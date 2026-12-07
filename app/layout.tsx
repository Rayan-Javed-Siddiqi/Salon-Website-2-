import type { Metadata } from "next";
import { HomepageBackdrop } from "../components/homepage-backdrop";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Global Hair Saloon", template: "%s | Global Hair Saloon" },
  description:
    "Explore Global Hair Saloon, a unisex salon for cuts, colour and styling.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="site">
          <HomepageBackdrop />
          {children}
        </div>
      </body>
    </html>
  );
}
