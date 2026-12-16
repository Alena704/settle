import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
export const viewport: Viewport = { viewportFit: "cover" };
export const metadata: Metadata = {
  title: "Settle",
  description: "Приложение для самостоятельного заселения в отель.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
