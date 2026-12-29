import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Loader2 } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import useLocaleStore from "../../stores/localeStore";
import usePileHistoryStore from "../../stores/usePileHistoryStore";
import { t } from "../../i18n/translations";
import EngravedAvatar from "../common/EngravedAvatar";
import LanguageSwitcher from "../common/LanguageSwitcher";
import { AppearanceSwitcher } from "../common/PreferencesControls";

export default function ProfileView({ isAdmin = false }) {
  const navigate = useNavigate();
  const locale = useLocaleStore((state) => state.locale);
  const { user, updateAvatar, updateProfile, isLoading: isAuthLoading } =
    useAuthStore();
  const { piles, isLoading: isPilesLoading, fetchPiles } =
    usePileHistoryStore();

  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({ name: "", birthday: "" });
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isAdmin) {
      fetchPiles();
    }
  }, [isAdmin, fetchPiles]);

  const handleStartEdit = () => {
    setFormData({
      name: user?.name || "",
      birthday: user?.birthday || "",
    });
    setIsEditing(true);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) await updateAvatar(file);
  };

  const handleSave = async () => {
    const result = await updateProfile(formData);
    if (result.success) setIsEditing(false);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const intlLocale =
      locale === "zh-TW" ? "zh-TW" : locale === "vi" ? "vi-VN" : "en-US";
    return date.toLocaleDateString(intlLocale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const recentPiles = piles.slice(0, 6);

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="animate-spin text-ink" size={24} strokeWidth={1.7} />
      </div>
    );
  }

  return (
    <div className="w-full min-h-[calc(100dvh-3.5rem)] grid grid-cols-1 lg:grid-cols-12 lg:divide-x divide-ink/10 font-sans text-ink">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        aria-label={t(locale, "profile.uploadAvatarAria")}
        onChange={handleFileChange}
      />

      {/* Left Identity Column */}
      <div className="lg:col-span-4 bg-stone/45 px-6 sm:px-8 lg:px-10 py-10 flex flex-col items-start gap-5 border-b lg:border-b-0 border-ink/10">
        <div>
          <h1 className="font-serif text-3xl font-normal text-ink">
            {isAdmin
              ? t(locale, "profile.adminTitle")
              : t(locale, "profile.userTitle")}
          </h1>
          <p className="text-xs text-umber mt-1">
            {isAdmin
              ? t(locale, "profile.adminSubtitle")
              : t(locale, "profile.userSubtitle")}
          </p>
        </div>

        <button
          type="button"
          aria-label={t(locale, "profile.changeAvatarAria")}
          className="group relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          onClick={() => fileInputRef.current?.click()}
        >
          <div className="relative overflow-hidden border border-ink/15 bg-surface">
            <EngravedAvatar
              user={user}
              size={112}
              textClassName="text-2xl"
              className={isAuthLoading ? "opacity-35" : ""}
            />
            <span className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
              <Camera className="text-white w-5 h-5" />
            </span>
            {isAuthLoading && (
              <span className="absolute inset-0 flex items-center justify-center bg-canvas/70">
                <Loader2 className="animate-spin text-ink" size={20} />
              </span>
            )}
          </div>
        </button>

        <div>
          <h2 className="text-lg font-medium text-ink">
            {user.name || t(locale, "profile.memberFallback")}
          </h2>
          <p className="font-mono text-xs text-umber mt-0.5 break-all">
            {user.email}
          </p>
          {user.zodiac_sign && (
            <p className="mt-2 font-mono text-[11px] text-bronze">
              {t(locale, "profile.natalSign", { sign: user.zodiac_sign })}
            </p>
          )}
        </div>

        <div className="w-full max-w-[240px] pt-3 space-y-2">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={handleSave}
                disabled={isAuthLoading}
                className="w-full py-2.5 px-4 bg-ink hover:bg-ink-hover text-canvas text-xs font-medium transition-colors"
              >
                {t(locale, "profile.saveChanges")}
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="w-full py-2.5 px-4 border border-ink/18 bg-surface text-ink hover:bg-stone text-xs font-medium transition-colors"
              >
                {t(locale, "profile.cancel")}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleStartEdit}
              className="w-full py-2.5 px-4 border border-ink/20 bg-surface hover:bg-ink hover:text-canvas text-ink text-xs font-medium transition-colors"
            >
              {t(locale, "profile.editProfile")}
            </button>
          )}
        </div>
      </div>

      {/* Right Details, Preferences & Recent Readings */}
      <div className="lg:col-span-8 flex flex-col divide-y divide-ink/10">
        <section className="px-6 sm:px-8 lg:px-10 py-10 space-y-6">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-umber">
            {t(locale, "profile.personalDetails")}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-6 max-w-2xl">
            <ProfileItem
              label={t(locale, "profile.name")}
              htmlFor={isEditing ? "profile-name" : undefined}
              isEditing={isEditing}
              value={user.name}
              input={
                <input
                  id="profile-name"
                  type="text"
                  autoComplete="name"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="mt-1 w-full border border-ink/20 bg-surface px-3 py-2 text-base md:text-sm text-ink focus:outline-none focus:border-ink"
                />
              }
            />

            <ProfileItem
              label={t(locale, "profile.email")}
              value={user.email}
              subValue={t(locale, "profile.loginEmailSub")}
            />

            <ProfileItem
              label={t(locale, "profile.birthDate")}
              htmlFor={isEditing ? "profile-birthday" : undefined}
              isEditing={isEditing}
              value={user.birthday || t(locale, "profile.notSet")}
              isTabular
              input={
                <input
                  id="profile-birthday"
                  type="date"
                  autoComplete="bday"
                  value={formData.birthday}
                  onChange={(e) =>
                    setFormData({ ...formData, birthday: e.target.value })
                  }
                  className="mt-1 w-full border border-ink/20 bg-surface px-3 py-2 text-base md:text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-ink"
                />
              }
            />

            <ProfileItem
              label={t(locale, "profile.zodiacSign")}
              value={user.zodiac_sign || t(locale, "profile.unassigned")}
              subValue={t(locale, "profile.zodiacSub")}
            />
          </div>

          {isAdmin && (user.is_active || user.is_superuser) && (
            <div className="pt-4 flex flex-wrap items-center gap-5 text-xs">
              {user.is_active && (
                <span className="inline-flex items-center gap-2 text-sage">
                  <span className="h-1.5 w-1.5 rounded-full bg-sage" />
                  <span>{t(locale, "profile.activeAccount")}</span>
                </span>
              )}
              {user.is_superuser && (
                <span className="text-bronze font-medium">
                  {t(locale, "profile.administrator")}
                </span>
              )}
            </div>
          )}
        </section>

        <section
          aria-labelledby="profile-preferences-heading"
          className="px-6 sm:px-8 lg:px-10 py-10 space-y-6"
        >
          <h3
            id="profile-preferences-heading"
            className="font-mono text-[11px] uppercase tracking-[0.14em] text-umber"
          >
            {t(locale, "prefs.heading")}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-6 max-w-2xl">
            <div className="space-y-2.5">
              <div>
                <div className="text-xs font-medium text-ink">
                  {t(locale, "prefs.appearance")}
                </div>
                <p className="text-xs text-umber mt-0.5 leading-relaxed">
                  {t(locale, "prefs.appearanceDesc")}
                </p>
              </div>
              <AppearanceSwitcher fullLabels />
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="text-xs font-medium text-ink">
                  {t(locale, "prefs.language")}
                </div>
                <p className="text-xs text-umber mt-0.5 leading-relaxed">
                  {t(locale, "prefs.languageDesc")}
                </p>
              </div>
              <LanguageSwitcher fullLabels />
            </div>
          </div>
        </section>

        {!isAdmin && (
          <section className="flex-1 flex flex-col">
            <div className="flex items-center justify-between px-6 sm:px-8 lg:px-10 py-5 border-b border-ink/10">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-umber">
                {t(locale, "profile.recentReadings")}
              </h3>
              {piles.length > 5 && (
                <button
                  type="button"
                  onClick={() => navigate("/piles")}
                  className="text-xs font-medium text-ink hover:text-bronze transition-colors"
                >
                  {t(locale, "profile.viewAll")}
                </button>
              )}
            </div>

            {isPilesLoading && piles.length === 0 ? (
              <div className="flex justify-center py-12">
                <Loader2 className="animate-spin text-ink" size={20} />
              </div>
            ) : recentPiles.length === 0 ? (
              <div className="px-6 sm:px-8 lg:px-10 py-12 text-xs text-umber">
                {t(locale, "profile.noReadings")}
              </div>
            ) : (
              <div className="divide-y divide-ink/08">
                {recentPiles.map((pile) => (
                  <div
                    key={pile.pile_id}
                    className="px-6 sm:px-8 lg:px-10 py-3.5 flex items-center justify-between hover:bg-stone/55 transition-colors"
                  >
                    <div className="space-y-0.5">
                      <div className="font-mono text-xs font-medium text-ink tabular-nums">
                        #{pile.pile_id.split("-")[0]}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-umber text-xs font-mono tabular-nums">
                        <span>{formatDate(pile.drawn_at)}</span>
                        <span>·</span>
                        <span className="font-sans">
                          {pile.pile_contents?.length || 0}{" "}
                          {(pile.pile_contents?.length || 0) === 1
                            ? t(locale, "profile.cardSingular")
                            : t(locale, "profile.cardPlural")}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/piles/${pile.pile_id}`, { state: { pile } })
                      }
                      className="text-xs font-medium text-ink hover:text-bronze transition-colors"
                      aria-label={t(locale, "profile.viewReadingAria", {
                        id: pile.pile_id.split("-")[0],
                      })}
                    >
                      {t(locale, "profile.open")}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

const ProfileItem = ({
  label,
  htmlFor,
  value,
  subValue,
  isEditing,
  isTabular = false,
  input,
}) => {
  return (
    <div className="space-y-1 min-w-0">
      {htmlFor ? (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium text-umber"
        >
          {label}
        </label>
      ) : (
        <div className="text-xs font-medium text-umber">{label}</div>
      )}
      {isEditing && input ? (
        input
      ) : (
        <div>
          <p
            className={`text-sm sm:text-[15px] font-medium text-ink break-words ${
              isTabular ? "font-mono tabular-nums" : "font-sans"
            }`}
          >
            {value || "—"}
          </p>
          {subValue && (
            <p className="text-xs text-muted mt-0.5">{subValue}</p>
          )}
        </div>
      )}
    </div>
  );
};
