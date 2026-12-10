import "../../globals.css";
import type { Metadata } from "next";
import { UnitProvider } from "@/components/UnitProvider";
import { baseMetadata } from "@/lib/metadata";

export const metadata: Metadata = {
  ...baseMetadata,
  title: {
    default: "WhereSunny — 가장 맑은 여행 주간을 찾아보세요",
    template: "%s · WhereSunny",
  },
  description:
    "월 평균이 아니라 주 단위 날씨. 250개 여행지 · 52주 · NASA 10년 데이터로, 비가 그치고 성수기 인파가 오기 전 딱 그 주간을 찾아드립니다.",
};

export default function KoLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <UnitProvider>{children}</UnitProvider>
      </body>
    </html>
  );
}
