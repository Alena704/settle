import type { Metadata } from "next";
import "./globals.css";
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
