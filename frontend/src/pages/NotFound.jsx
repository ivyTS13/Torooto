import React from "react";
import { Link } from "react-router-dom";
import useLocaleStore from "../stores/localeStore";
import { t } from "../i18n/translations";

const NotFound = () => {
  const locale = useLocaleStore((state) => state.locale);
  return (
    <main className="min-h-[100dvh] bg-canvas flex flex-col items-center justify-center px-6 py-12 font-sans text-ink">
      <div className="max-w-md w-full space-y-4">
        <p className="font-mono text-xs text-umber tabular-nums">404</p>
        <h1 className="font-serif text-4xl font-normal text-ink">
          {t(locale, "errors.notFoundTitle")}
        </h1>
        <p className="text-sm text-umber leading-relaxed">
          {t(locale, "errors.notFoundDesc")}
        </p>
        <div className="pt-3 border-t border-ink/10">
          <Link
            to="/"
            className="inline-flex items-center bg-ink hover:bg-ink-hover px-5 py-2.5 text-xs font-medium text-canvas transition-colors"
          >
            {t(locale, "errors.returnToReadingRoom")}
          </Link>
        </div>
      </div>
    </main>
  );
};

export default NotFound;
