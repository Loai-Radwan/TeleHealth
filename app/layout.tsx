import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./motion.css";
import "./map.css";
import "./care-pages.css";
import "./readability.css";
import "./redesign.css";
import { LanguageProvider } from "./components/language-provider";
import DoctorFinderWidget from "./components/doctor-finder-widget";

export const metadata: Metadata = {
  title: "TELE HEALTH — رعايتك تبدأ من هنا",
  description: "منصة تجريبية للبحث عن الأطباء والمنشآت الصحية وطلب المواعيد في اليمن.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><LanguageProvider>{children}<DoctorFinderWidget /></LanguageProvider></body></html>;
}


