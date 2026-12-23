export const AVATAR_THEMES = [
  { key: "amber", label: "Warm Amber", value: "bg-gradient-to-tr from-amber-200 to-orange-200 text-amber-900 border border-amber-300" },
  { key: "emerald", label: "Emerald Luxury", value: "bg-gradient-to-tr from-emerald-200 to-teal-200 text-emerald-950 border border-emerald-300" },
  { key: "ocean", label: "Ocean Blue", value: "bg-gradient-to-tr from-blue-200 to-indigo-200 text-blue-950 border border-blue-300" },
  { key: "violet", label: "Deep Violet", value: "bg-gradient-to-tr from-purple-200 to-pink-200 text-purple-950 border border-purple-300" },
  { key: "midnight", label: "Midnight Dark", value: "bg-[#0F4A38] text-white border border-emerald-600" },
];

export function avatarThemeClass(key: string | null | undefined): string {
  return (AVATAR_THEMES.find((theme) => theme.key === key) || AVATAR_THEMES[0]).value;
}
