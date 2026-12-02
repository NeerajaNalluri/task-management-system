// Root layout: the <html> and <body> around every page.
import EnvBadge from "../components/EnvBadge";
import Providers from "../components/Providers";
import { APP_ENV } from "../lib/config";
import "./globals.css";

export const metadata = {
  title: !APP_ENV || APP_ENV === "prod" ? "Task Manager" : `Task Manager (${APP_ENV.toUpperCase()})`,
  description: "Task management system (Next.js frontend for the Flask API)",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Providers>{children}</Providers>
        <EnvBadge />
      </body>
    </html>
  );
}
