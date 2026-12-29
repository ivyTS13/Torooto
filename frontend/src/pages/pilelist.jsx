import React from "react";
import PileHistoryView from "../components/piles/PileHistoryView";
import useLocaleStore from "../stores/localeStore";
import { t } from "../i18n/translations";

export default function PileList() {
  const locale = useLocaleStore((state) => state.locale);
  return (
    <PileHistoryView
      basePath="/admin/piles"
      title={t(locale, "adminNav.savedReadings")}
      subtitle={t(locale, "adminNav.savedReadingsSubtitle")}
    />
  );
}
