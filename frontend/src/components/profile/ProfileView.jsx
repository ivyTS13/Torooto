import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Loader2 } from "lucide-react";
import useAuthStore from "../../stores/authStore";
import usePileHistoryStore from "../../stores/usePileHistoryStore";
import EngravedAvatar from "../common/EngravedAvatar";

export default function ProfileView({ isAdmin = false }) {
  const navigate = useNavigate();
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
    return date.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const recentPiles = piles.slice(0, 5);

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="animate-spin text-[#C5A059]" size={28} strokeWidth={1.7} />
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 md:px-8 pb-16 font-sans text-[#EDE7DC] space-y-6">
      <header className="pb-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl tracking-[0.06em] uppercase text-[#F7F3EB]">
            {isAdmin ? "Admin Profile" : "Account & Profile"}
          </h1>
          <p className="text-sm text-[#9E9689] mt-1">
            {isAdmin
              ? "Manage your administrator identity and account details."
              : "Manage your personal details, avatar, and recent saved spreads."}
          </p>
        </div>

        {user.zodiac_sign && (
          <p className="font-mono text-xs text-[#DFC285] self-start sm:self-auto">
            Natal sign: {user.zodiac_sign}
          </p>
        )}
      </header>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        aria-label="Upload profile image"
        onChange={handleFileChange}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-sm border border-white/[0.09] bg-[#131217] p-6 flex flex-col items-center">
            <button
              type="button"
              aria-label="Change profile picture"
              className="group relative cursor-pointer mb-4 rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="relative overflow-hidden rounded-sm border border-[#C5A059]/30 bg-[#18161F]">
                <EngravedAvatar
                  user={user}
                  size={120}
                  textClassName="text-2xl"
                  className={isAuthLoading ? "opacity-35" : ""}
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                  <Camera className="text-[#DFC285] w-6 h-6" />
                </span>
                {isAuthLoading && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/60">
                    <Loader2 className="animate-spin text-[#C5A059]" size={22} />
                  </span>
                )}
              </div>
            </button>

            <h2 className="text-lg font-semibold text-[#F7F3EB] text-center">
              {user.name || "Member"}
            </h2>
            <p className="font-mono text-xs text-[#9E9689] mt-0.5 truncate max-w-full">
              {user.email}
            </p>

            <div className="w-full pt-5 mt-5 border-t border-white/[0.08] space-y-2">
              {isEditing ? (
                <>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isAuthLoading}
                    className="w-full py-2 px-4 rounded-sm bg-[#C5A059] hover:bg-[#D2B06B] text-[#0B0A0E] text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8E2D5]"
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="w-full py-2 px-4 rounded-sm border border-white/[0.1] bg-[#1A1821] text-[#CFC7BA] hover:text-[#F5F0E6] text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleStartEdit}
                  className="w-full py-2 px-4 rounded-sm border border-white/[0.12] bg-[#1A1821] hover:border-[#C5A059]/60 text-[#F5F0E6] text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                >
                  Edit Profile
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-sm border border-white/[0.09] bg-[#131217] p-6">
            <h3 className="text-sm font-semibold text-[#F5F0E6] pb-3.5 mb-5 border-b border-white/[0.08]">
              Personal Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <ProfileItem
                label="Name"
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
                    className="mt-1 w-full rounded-sm border border-white/[0.12] bg-[#0B0A0E] px-3 py-2 text-sm text-[#F5F0E6] focus:outline-none focus:border-[#C5A059]"
                  />
                }
              />

              <ProfileItem
                label="Email"
                value={user.email}
                subValue="Account login email"
              />

              <ProfileItem
                label="Birth Date"
                htmlFor={isEditing ? "profile-birthday" : undefined}
                isEditing={isEditing}
                value={user.birthday || "Not set"}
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
                    className="mt-1 w-full rounded-sm border border-white/[0.12] bg-[#0B0A0E] px-3 py-2 text-sm font-mono tabular-nums text-[#F5F0E6] focus:outline-none focus:border-[#C5A059] [color-scheme:dark]"
                  />
                }
              />

              <ProfileItem
                label="Zodiac Sign"
                value={user.zodiac_sign || "Unassigned"}
                subValue="Derived automatically from birth date"
              />
            </div>

            {isAdmin && (user.is_active || user.is_superuser) && (
              <div className="mt-6 pt-4 border-t border-white/[0.08] flex flex-wrap items-center gap-4 text-xs">
                {user.is_active && (
                  <span className="inline-flex items-center gap-2 text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span>Active Account</span>
                  </span>
                )}
                {user.is_superuser && (
                  <span className="text-[#DFC285] font-medium">
                    Administrator
                  </span>
                )}
              </div>
            )}
          </div>

          {!isAdmin && (
            <div className="rounded-sm border border-white/[0.09] bg-[#131217] p-6">
              <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-white/[0.08]">
                <h3 className="text-sm font-semibold text-[#F5F0E6]">
                  Recent Readings
                </h3>
                {piles.length > 5 && (
                  <button
                    type="button"
                    onClick={() => navigate("/piles")}
                    className="text-xs font-medium text-[#DFC285] hover:text-[#F7F3EB] transition-colors rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                  >
                    View all
                  </button>
                )}
              </div>

              {isPilesLoading && piles.length === 0 ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="animate-spin text-[#C5A059]" size={22} />
                </div>
              ) : recentPiles.length === 0 ? (
                <div className="text-xs text-[#9E9689] py-8 text-center rounded-sm border border-white/[0.06] bg-[#0E0D12]">
                  No saved readings yet. Draw and save a spread in the Reading Room to see it here.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.07] rounded-sm border border-white/[0.07] bg-[#0E0D12] overflow-hidden">
                  {recentPiles.map((pile) => (
                    <div
                      key={pile.pile_id}
                      className="px-4 py-3 flex items-center justify-between hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="font-mono text-xs text-[#DFC285] tabular-nums">
                          #{pile.pile_id.split("-")[0]}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[#9E9689] text-xs font-mono tabular-nums">
                          <span>{formatDate(pile.drawn_at)}</span>
                          <span>·</span>
                          <span className="font-sans text-[#CFC7BA]">
                            {pile.pile_contents?.length || 0} card
                            {pile.pile_contents?.length !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/piles/${pile.pile_id}`, { state: { pile } })
                        }
                        className="px-2.5 py-1 text-xs font-medium text-[#CFC7BA] hover:text-[#DFC285] rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C5A059]"
                        aria-label={`View reading ${pile.pile_id.split("-")[0]}`}
                      >
                        Open
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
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
          className="block text-xs font-medium text-[#9E9689]"
        >
          {label}
        </label>
      ) : (
        <div className="text-xs font-medium text-[#9E9689]">{label}</div>
      )}
      {isEditing && input ? (
        input
      ) : (
        <div>
          <p
            className={`text-sm sm:text-base font-medium text-[#F5F0E6] break-words ${
              isTabular ? "font-mono tabular-nums" : "font-sans"
            }`}
          >
            {value || "—"}
          </p>
          {subValue && (
            <p className="text-xs text-[#8E867B] mt-0.5">{subValue}</p>
          )}
        </div>
      )}
    </div>
  );
};
