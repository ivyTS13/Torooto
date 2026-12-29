import React from "react";
import { Link } from "react-router-dom";
import useLocaleStore from "../stores/localeStore";
import { t } from "../i18n/translations";

const ServerError = () => {
  const locale = useLocaleStore((state) => state.locale);
  return (
    <main className="min-h-[100dvh] bg-canvas flex flex-col items-center justify-center px-6 py-12 font-sans text-ink">
      <div className="max-w-md w-full space-y-4">
        <p className="font-mono text-xs text-carmine tabular-nums">500</p>
        <h1 className="font-serif text-4xl font-normal text-ink">
          {t(locale, "errors.serverTitle")}
        </h1>
        <p className="text-sm text-umber leading-relaxed">
          {t(locale, "errors.serverDesc")}
        </p>
        <div className="pt-3 border-t border-ink/10 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-danger-bg hover:bg-danger-hover px-5 py-2.5 text-xs font-medium text-white transition-colors"
          >
            {t(locale, "errors.reloadPage")}
          </button>
          <Link
            to="/"
            className="border border-ink/20 bg-surface hover:bg-stone px-5 py-2.5 text-xs font-medium text-ink transition-colors"
          >
            {t(locale, "errors.returnHome")}
          </Link>
        </div>
      </div>
    </main>
  );
};

export default ServerError;
