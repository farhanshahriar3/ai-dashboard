"use client";

import React, { useState } from "react";
import {
  User,
  Mail,
  Phone,
  MapPin,
  Clock,
  Shield,
  Briefcase,
  Calendar,
  Sparkles,
  Save,
  CheckCircle2,
  Lock,
  Bell,
  Camera,
  Layers,
  Zap,
} from "lucide-react";
import { useDashboard } from "@/context/dashboard-context";
import { PasswordInput } from "@/components/auth/password-input";
import { AVATAR_THEMES } from "@/lib/avatar-themes";
import { passwordProblem } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/context/toast-context";

export function ProfileView() {
  const { currentUser, updateProfile, changePassword, projects, tasks, supabaseUserId, activeCompany } = useDashboard();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<"general" | "security" | "notifications">("general");

  // Form State initialized from currentUser
  const [formData, setFormData] = useState({
    name: currentUser.name,
    title: currentUser.title,
    bio: currentUser.bio,
    phone: currentUser.phone,
    department: currentUser.department,
    location: currentUser.location,
    timezone: currentUser.timezone,
    avatarBg: currentUser.avatarBg,
  });

  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const { name, title, bio, phone, department, location, timezone, avatarBg } = formData;
    const result = await updateProfile({ name, title, bio, phone, department, location, timezone, avatarBg });
    setIsSaving(false);
    if (result.ok) {
      showToast("Profile Updated", "Your ASTRO user profile has been saved successfully.");
    } else {
      showToast("Profile not saved", result.error, "error");
    }
  };

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(newPassword);
    if (problem) {
      showToast("Password not changed", problem, "error");
      return;
    }
    setIsSaving(true);
    const result = await changePassword(currentPassword, newPassword);
    setIsSaving(false);
    if (result.ok) {
      setCurrentPassword("");
      setNewPassword("");
      showToast("Password Changed", "Use your new password next time you sign in.");
    } else {
      showToast("Password not changed", result.error, "error");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl mx-auto pb-10">
      {/* Header Profile Banner */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#0F4A38] via-[#145C46] to-[#0A3327] text-white p-6 sm:p-8 shadow-orbit-hover border border-emerald-800/40">
        {/* Background decorative SVG circles */}
        <div className="absolute right-0 top-0 w-80 h-80 bg-white/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="relative group">
            <Avatar
              initials={currentUser.initials}
              name={currentUser.name}
              avatarBg={formData.avatarBg}
              size="xl"
              status="online"
              className="w-20 h-20 sm:w-24 sm:h-24 ring-4 ring-white/20 shadow-xl"
            />
            <div className="absolute inset-0 bg-black/40 rounded-full opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer text-white">
              <Camera className="w-6 h-6" />
            </div>
          </div>

          <div className="flex-1 text-center sm:text-left space-y-1.5">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-sans text-white">
                {currentUser.name}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/15 text-emerald-100 border border-white/20">
                {currentUser.role}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-emerald-100/80 font-medium">
              {currentUser.title} • {currentUser.department}
            </p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-emerald-100/70 pt-2">
              <span className="flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" />
                {currentUser.email}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {currentUser.location}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {currentUser.timezone}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card text-center sm:text-left">
          <span className="text-xs text-neutral-400 font-medium">My Projects</span>
          <p className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50 mt-1">
            {projects.filter((p) => p.team.some((m) => m.id === supabaseUserId)).length}
          </p>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">In this business</span>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card text-center sm:text-left">
          <span className="text-xs text-neutral-400 font-medium">My Open Tasks</span>
          <p className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50 mt-1">
            {tasks.filter((t) => !t.completed && t.assigneeId === supabaseUserId).length}
          </p>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">Assigned to me</span>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card text-center sm:text-left">
          <span className="text-xs text-neutral-400 font-medium">Tasks Completed</span>
          <p className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50 mt-1">
            {tasks.filter((t) => t.completed && t.assigneeId === supabaseUserId).length}
          </p>
          <span className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold">Last 90 days</span>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card text-center sm:text-left">
          <span className="text-xs text-neutral-400 font-medium">Workspace Role</span>
          <p className="text-2xl font-extrabold text-neutral-900 dark:text-neutral-50 mt-1 capitalize">
            {currentUser.role || "None"}
          </p>
          <span className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold">{activeCompany?.company.name || "No business"}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] rounded-2xl w-fit shadow-xs">
        <button
          onClick={() => setActiveTab("general")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "general"
              ? "bg-[#0F4A38] text-white shadow-xs dark:bg-emerald-600"
              : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
          }`}
        >
          Edit Profile
        </button>
        <button
          onClick={() => setActiveTab("security")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "security"
              ? "bg-[#0F4A38] text-white shadow-xs dark:bg-emerald-600"
              : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
          }`}
        >
          Security & Password
        </button>
        <button
          onClick={() => setActiveTab("notifications")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === "notifications"
              ? "bg-[#0F4A38] text-white shadow-xs dark:bg-emerald-600"
              : "text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200"
          }`}
        >
          Notifications
        </button>
      </div>

      {/* Main Tab Content */}
      {activeTab === "general" && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
                General Profile Information
              </h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                Update your public ASTRO identity, contact info, and title.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Work Email *
                </label>
                <input
                  type="email"
                  readOnly
                  title="Your sign-in email cannot be changed here."
                  value={currentUser.email}
                  className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Job Title
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Department
                </label>
                <input
                  type="text"
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Location
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Timezone
                </label>
                <input
                  type="text"
                  value={formData.timezone}
                  onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Avatar Theme Color Selector */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
                Avatar Gradient Theme
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {AVATAR_THEMES.map((theme) => {
                  const isSelected = formData.avatarBg === theme.value;
                  return (
                    <button
                      type="button"
                      key={theme.label}
                      onClick={() => setFormData({ ...formData, avatarBg: theme.value })}
                      className={`flex items-center gap-2.5 p-2.5 rounded-2xl border text-left text-xs transition-all ${
                        isSelected
                          ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/50 dark:bg-emerald-950/40"
                          : "border-neutral-200 dark:border-neutral-700 hover:border-neutral-300"
                      }`}
                    >
                      <span className={`w-5 h-5 rounded-full shrink-0 shadow-xs ${theme.value}`} />
                      <span className="truncate font-medium text-neutral-800 dark:text-neutral-200">
                        {theme.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                Bio & Background
              </label>
              <textarea
                rows={3}
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-black/[0.06] dark:border-white/[0.08]">
              <Button type="submit" variant="primary" isLoading={isSaving} className="px-6">
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </Button>
            </div>
          </form>
        </div>
      )}

      {activeTab === "security" && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card space-y-6">
          <div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-50">
              Account Security & Credentials
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Change the password you use to sign in.
            </p>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
            <PasswordInput id="current-password" label="Current password" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
            <PasswordInput id="new-password" label="New password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" />
            <Button type="submit" variant="secondary" isLoading={isSaving}>
              <Lock className="w-4 h-4 mr-1.5" />
              Update Password
            </Button>
          </form>
        </div>
      )}

      {activeTab === "notifications" && (
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#121D17] border border-black/[0.05] dark:border-white/[0.07] shadow-orbit-card space-y-6">
          <div>
            <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-50">
              Notification Preferences
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Configure how ASTRO alerts you for sprint events and team activity.
            </p>
          </div>

          <div className="space-y-3">
            {[
              { title: "Direct Mentions & Comments", desc: "Notify when someone tags @totok in project threads" },
              { title: "Task Assignment & Milestones", desc: "Notify when new deliverables are assigned to you" },
              { title: "Sprint & Meeting Reminders", desc: "Notify 15 minutes before scheduled meetings" },
              { title: "Weekly Workspace Digest", desc: "Summary email every Monday at 9:00 AM" },
            ].map((pref, i) => (
              <label
                key={i}
                className="flex items-center justify-between p-4 rounded-2xl bg-neutral-50 dark:bg-[#192620] border border-neutral-200/60 dark:border-neutral-800 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-neutral-800 dark:text-neutral-200">{pref.title}</p>
                  <p className="text-xs text-neutral-400 mt-0.5">{pref.desc}</p>
                </div>
                <input
                  type="checkbox"
                  defaultChecked
                  className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
