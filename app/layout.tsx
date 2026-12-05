import type { Metadata, Viewport } from "next";
import { Kantumruy_Pro, Moul } from "next/font/google";
import RegisterSW from "@/components/RegisterSW";
import "./globals.css";

const kantumruy = Kantumruy_Pro({
  subsets: ["khmer", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-body",
  display: "swap",
});

const moul = Moul({
  subsets: ["khmer"],
  weight: "400",
  variable: "--font-shop",
  display: "swap",
});

export const metadata: Metadata = {
  title: "សៀវភៅចំណូលហាងម៉ូតូ",
  description: "កត់ត្រាចំណូលប្រចាំថ្ងៃ សម្រាប់ហាងជួសជុលម៉ូតូ",
  applicationName: "សៀវភៅចំណូល",
  appleWebApp: {
    capable: true,
    title: "សៀវភៅចំណូល",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#c4161c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="km" className={`${kantumruy.variable} ${moul.variable}`}>
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
