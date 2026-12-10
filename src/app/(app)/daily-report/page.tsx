import type { Metadata } from "next";
import { DailyReportPage } from "@/components/daily-report/daily-report-page";

export const metadata: Metadata = { title: "Daily Report" };

export default function Page() {
  return <DailyReportPage />;
}
