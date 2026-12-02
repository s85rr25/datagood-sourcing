import type { ReactNode } from "react";
import { DEMO } from "@/lib/demo.ts";
import "./globals.css";

export const metadata = {
  title: "DataGood Sourcing",
  description: "Client sourcing for DataGood at UC Berkeley",
  icons: { icon: "/heart.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Noto+Serif:wght@400&display=swap"
        />
      </head>
      <body>
        {DEMO && (
          <div style={{ background: "#fff4e5", color: "#7a4b00", fontSize: 13, textAlign: "center", padding: "6px 12px" }}>
            Demo with made-up sample data. Nothing is sent and nothing leaves this browser.
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
