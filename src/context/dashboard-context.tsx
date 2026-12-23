"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useToast } from "@/context/toast-context";
import { AVATAR_THEMES, avatarThemeClass } from "@/lib/avatar-themes";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  AppModule,
  CompanyMemberPermissionRow,
  CompanyMemberRow,
  CompanyRow,
  OperatingModel,
} from "@/types/database";
import type { UserProfile } from "@/types/dashboard";
import { useWorkspace, type Workspace } from "@/hooks/use-workspace";
import { initialsOf } from "@/lib/utils";
import type { MyInvitation } from "@/lib/team";
import { describeError } from "@/lib/workspace";

/** What the project or task form is open for: a new record, or the one with this id. */
export interface FormTarget {
  id?: string;
  /** Preselects the project of a new task. */
  projectId?: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  needsEmailConfirmation?: boolean;
  /** Sign-in was refused because the email is not confirmed yet. */
  emailNotConfirmed?: boolean;
}

export interface CompanyMembershipContext {
  company: CompanyRow;
  membership: CompanyMemberRow;
  permissions: CompanyMemberPermissionRow[];
}

// Shown until the signed-in user's own profile has loaded.
const EMPTY_USER_PROFILE: UserProfile = {
  id: "",
  name: "",
  email: "",
  role: "",
  title: "",
  avatarBg: avatarThemeClass(null),
  initials: "",
  bio: "",
  phone: "",
  department: "",
  location: "",
  timezone: "",
  joinDate: "",
  status: "online",
};

interface DashboardContextType extends Workspace {
  // User Profile & Authentication
  currentUser: UserProfile;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  supabaseUserId: string | null;
  updateProfile: (updatedData: Partial<UserProfile>) => Promise<AuthActionResult>;
  login: (email: string, password: string, name?: string) => Promise<AuthActionResult>;
  signup: (name: string, email: string, password: string) => Promise<AuthActionResult>;
  loginWithOAuth: (provider: "google" | "github", nextPath?: string) => Promise<AuthActionResult>;
  resendConfirmation: (email: string) => Promise<AuthActionResult>;
  requestPasswordReset: (email: string) => Promise<AuthActionResult>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authMode: "login" | "signup";
  setAuthMode: (mode: "login" | "signup") => void;

  // Multi-Tenant Company & Onboarding Context
  companies: CompanyMembershipContext[];
  activeCompany: CompanyMembershipContext | null;
  setActiveCompanyId: (companyId: string) => void;
  refreshCompanies: () => Promise<void>;
  isOnboardingOpen: boolean;
  setIsOnboardingOpen: (open: boolean) => void;
  /** Open invitations to join another business. */
  myInvitations: MyInvitation[];
  isInvitationsOpen: boolean;
  setIsInvitationsOpen: (open: boolean) => void;
  answerInvitation: (invitationId: string, accept: boolean) => Promise<AuthActionResult>;
  hasModulePermission: (module: AppModule, action?: "read" | "write" | "delete" | "approve") => boolean;
  activeOperatingModel: OperatingModel | null;

  // Navigation & Layout
  activeTab: string;
  setActiveTab: (tab: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;

  // Modals & Palettes
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  projectForm: FormTarget | null;
  setProjectForm: (target: FormTarget | null) => void;
  openProjectId: string | null;
  setOpenProjectId: (id: string | null) => void;
  taskForm: FormTarget | null;
  setTaskForm: (target: FormTarget | null) => void;
  isDownloadAppOpen: boolean;
  setIsDownloadAppOpen: (open: boolean) => void;

  // Stopwatch, kept in this browser tab only
  timerState: {
    isRunning: boolean;
    seconds: number;
    activeProject: string;
    todayTrackedSeconds: number;
  };
  toggleTimer: () => void;
  resetTimer: () => void;
  setTimerProject: (projectName: string) => void;
}

const DashboardContext = createContext<DashboardContextType | undefined>(undefined);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  // Authentication & User Profile State
  const [currentUser, setCurrentUser] = useState<UserProfile>(EMPTY_USER_PROFILE);
  const { showToast } = useToast();
  const loadedUserId = useRef<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  // Multi-Tenant Company & Onboarding State
  const [companies, setCompanies] = useState<CompanyMembershipContext[]>([]);
  const [activeCompanyId, setActiveCompanyIdState] = useState<string | null>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [myInvitations, setMyInvitations] = useState<MyInvitation[]>([]);
  const [isInvitationsOpen, setIsInvitationsOpen] = useState<boolean>(false);

  // Navigation
  const [activeTab, setActiveTab] = useState<string>("Dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // Modals
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [projectForm, setProjectForm] = useState<FormTarget | null>(null);
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);
  const [taskForm, setTaskForm] = useState<FormTarget | null>(null);
  const [isDownloadAppOpen, setIsDownloadAppOpen] = useState<boolean>(false);

  // Time Tracker State
  const [timerState, setTimerState] = useState({
    isRunning: false,
    seconds: 0,
    activeProject: "",
    todayTrackedSeconds: 0,
  });

  // Ticking Timer Effect
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (timerState.isRunning) {
      interval = setInterval(() => {
        setTimerState((prev) => ({
          ...prev,
          seconds: prev.seconds + 1,
          todayTrackedSeconds: prev.todayTrackedSeconds + 1,
        }));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [timerState.isRunning]);

  const toggleTimer = useCallback(() => {
    setTimerState((prev) => ({ ...prev, isRunning: !prev.isRunning }));
  }, []);

  const resetTimer = useCallback(() => {
    setTimerState((prev) => ({ ...prev, isRunning: false, seconds: 0 }));
  }, []);

  const setTimerProject = useCallback((projectName: string) => {
    setTimerState((prev) => ({ ...prev, activeProject: projectName }));
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const getSafeSupabase = useCallback(() => {
    try {
      return getSupabaseBrowserClient();
    } catch {
      return null;
    }
  }, []);

  const loadUserWorkspace = useCallback(
    async (userId: string, email: string | undefined, fallbackName?: string) => {
      const supabase = getSafeSupabase();
      if (!supabase) return;

      const [
        { data: profile },
        { data: memberships, error: membershipsError },
        { data: permissions },
        { data: invitations, error: invitationsError },
      ] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase
          .from("company_members")
          // Name the columns: settings and created_by are not readable by members,
          // and asking for them makes the database refuse the whole request.
          .select(
            "*, company:companies(id, name, slug, industry, business_size, country, default_currency, timezone, created_at, updated_at)"
          )
          .eq("user_id", userId)
          .eq("status", "active")
          .order("created_at", { ascending: true }),
        supabase.from("company_member_permissions").select("*").eq("user_id", userId),
        supabase.rpc("get_my_invitations"),
      ]);

      if (invitationsError) console.error("Could not load invitations:", invitationsError.message);
      const openInvitations = (invitations || []) as MyInvitation[];
      setMyInvitations(openInvitations);
      if (openInvitations.length > 0) setIsInvitationsOpen(true);

      const resolvedName =
        profile?.full_name ||
        fallbackName ||
        (email ? email.split("@")[0].replace(/[._]/g, " ") : "ASTRO User");

      setCurrentUser({
        ...EMPTY_USER_PROFILE,
        id: userId,
        name: resolvedName,
        email: email || "",
        phone: profile?.phone || "",
        title: profile?.job_title || "",
        bio: profile?.bio || "",
        department: profile?.department || "",
        location: profile?.location || "",
        timezone: profile?.timezone || "",
        avatarUrl: profile?.avatar_url || undefined,
        avatarBg: avatarThemeClass(profile?.avatar_theme),
        initials: initialsOf(resolvedName),
      });

      // The name typed at sign-up, or sent by Google or GitHub, only reaches the
      // profile once the user is signed in.
      if (profile && !profile.full_name && fallbackName) {
        await supabase.from("profiles").update({ full_name: fallbackName }).eq("id", userId);
      }

      if (membershipsError) {
        // A failed request is not "no companies", so do not open onboarding.
        console.error("Could not load companies:", membershipsError.message);
        showToast("Could not load your businesses", "Check your connection and refresh the page.", "error");
        return;
      }

      const rawMemberships = (memberships || []) as Array<
        CompanyMemberRow & { company: CompanyRow | null }
      >;

      const validMemberships = rawMemberships.filter(
        (m): m is CompanyMemberRow & { company: CompanyRow } => Boolean(m.company)
      );

      const enriched: CompanyMembershipContext[] = validMemberships.map(({ company, ...membership }) => ({
        company,
        membership,
        permissions: ((permissions || []) as CompanyMemberPermissionRow[]).filter(
          (permission) => permission.company_id === company.id
        ),
      }));

      setCompanies(enriched);

      if (enriched.length > 0) {
        const storedId =
          typeof window !== "undefined"
            ? window.localStorage.getItem("astro_active_company_id")
            : null;
        const matched = enriched.find((c) => c.company.id === storedId);
        const chosenId = matched ? matched.company.id : enriched[0].company.id;
        setActiveCompanyIdState(chosenId);
      } else {
        setActiveCompanyIdState(null);
        // Someone who was invited should join, not start a second business.
        setIsOnboardingOpen(openInvitations.length === 0);
      }
    },
    [getSafeSupabase, showToast]
  );

  const refreshCompanies = useCallback(async () => {
    if (!supabaseUserId) return;
    await loadUserWorkspace(supabaseUserId, currentUser.email, currentUser.name);
  }, [supabaseUserId, currentUser.email, currentUser.name, loadUserWorkspace]);

  const setActiveCompanyId = useCallback(
    (companyId: string) => {
      setActiveCompanyIdState(companyId);
      setProjectForm(null);
      setOpenProjectId(null);
      setTaskForm(null);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("astro_active_company_id", companyId);
      }
    },
    []
  );

  const answerInvitation = useCallback(
    async (invitationId: string, accept: boolean): Promise<AuthActionResult> => {
      const supabase = getSafeSupabase();
      if (!supabase) return { ok: false, error: "Supabase client is not configured." };
      const { data, error } = await supabase.rpc(
        accept ? "accept_company_invitation" : "decline_company_invitation",
        { p_invitation_id: invitationId }
      );
      if (error) return { ok: false, error: describeError(error) };
      if (accept && typeof data === "string") setActiveCompanyId(data);
      await refreshCompanies();
      return { ok: true };
    },
    [getSafeSupabase, setActiveCompanyId, refreshCompanies]
  );

  // Hydrate Supabase Auth session & listen for auth changes
  useEffect(() => {
    const supabase = getSafeSupabase();
    if (!supabase) {
      setIsAuthLoading(false);
      return;
    }

    // Fires once with the stored session, then on every sign-in, sign-out and
    // token renewal, including those made in another tab.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      const previousUserId = loadedUserId.current;

      if (!user) {
        loadedUserId.current = null;
        setIsAuthenticated(false);
        setSupabaseUserId(null);
        setCompanies([]);
        setActiveCompanyIdState(null);
        setIsAuthLoading(false);
        // A full page load drops everything the last user had on screen.
        if (previousUserId) window.location.replace("/login");
        return;
      }

      if (previousUserId === user.id) return;
      if (previousUserId) {
        window.location.replace("/");
        return;
      }

      loadedUserId.current = user.id;
      setSupabaseUserId(user.id);
      setIsAuthenticated(true);
      // Supabase holds a lock during this callback, so query after it returns.
      setTimeout(() => {
        void loadUserWorkspace(
          user.id,
          user.email,
          (user.user_metadata?.full_name || user.user_metadata?.name) as string | undefined
        ).finally(() => setIsAuthLoading(false));
      }, 0);
    });

    return () => data.subscription.unsubscribe();
  }, [getSafeSupabase, loadUserWorkspace]);

  // Update Profile Method (persists to public.profiles when authenticated)
  const updateProfile = useCallback(
    async (updatedData: Partial<UserProfile>): Promise<AuthActionResult> => {
      const supabase = getSafeSupabase();
      if (!supabase || !supabaseUserId) {
        return { ok: false, error: "Sign in to update your profile." };
      }

      const { name, phone, title, bio, department, location, timezone, avatarBg, avatarUrl } = updatedData;
      const avatarTheme = AVATAR_THEMES.find((theme) => theme.value === avatarBg)?.key;
      // Undefined fields are left out of the request, so they stay unchanged.
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: name,
          phone,
          job_title: title,
          bio,
          department,
          location,
          timezone,
          avatar_theme: avatarTheme,
          avatar_url: avatarUrl,
        })
        .eq("id", supabaseUserId);
      if (error) return { ok: false, error: error.message };

      setCurrentUser((prev) => ({
        ...prev,
        ...updatedData,
        initials: name ? initialsOf(name) : prev.initials,
      }));
      return { ok: true };
    },
    [getSafeSupabase, supabaseUserId]
  );

  // Real Supabase Auth Methods
  const login = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      const supabase = getSafeSupabase();
      if (!supabase) {
        return { ok: false, error: "Supabase client is not configured." };
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        return {
          ok: false,
          error: error.message,
          emailNotConfirmed: error.code === "email_not_confirmed",
        };
      }
      return { ok: true };
    },
    [getSafeSupabase]
  );

  const signup = useCallback(
    async (name: string, email: string, password: string): Promise<AuthActionResult> => {
      const supabase = getSafeSupabase();
      if (!supabase) {
        return { ok: false, error: "Supabase client is not configured." };
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true, needsEmailConfirmation: !data.session };
    },
    [getSafeSupabase]
  );

  const loginWithOAuth = useCallback(
    async (provider: "google" | "github", nextPath = "/"): Promise<AuthActionResult> => {
      const supabase = getSafeSupabase();
      if (!supabase) {
        return { ok: false, error: "Supabase client is not configured." };
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    },
    [getSafeSupabase]
  );

  const resendConfirmation = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      const supabase = getSafeSupabase();
      if (!supabase) return { ok: false, error: "Supabase client is not configured." };
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
        // Supabase does not add a sign-in code to resent emails. The link still
        // confirms the address, and the user then signs in with the password.
        options: { emailRedirectTo: `${window.location.origin}/login?confirmed=1` },
      });
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    [getSafeSupabase]
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      const supabase = getSafeSupabase();
      if (!supabase) return { ok: false, error: "Supabase client is not configured." };
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    [getSafeSupabase]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<AuthActionResult> => {
      const supabase = getSafeSupabase();
      if (!supabase) return { ok: false, error: "Supabase client is not configured." };
      const { error: currentError } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: currentPassword,
      });
      if (currentError) {
        return {
          ok: false,
          error:
            currentError.code === "invalid_credentials"
              ? "Your current password is not correct."
              : currentError.message,
        };
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      return error ? { ok: false, error: error.message } : { ok: true };
    },
    [getSafeSupabase, currentUser.email]
  );

  const logout = useCallback(async () => {
    const { error } = (await getSafeSupabase()?.auth.signOut()) || {};
    if (error) {
      showToast("Could not sign out", "You are still signed in. Check your connection and try again.", "error");
    }
    // On success the sign-out event above opens the sign-in page.
  }, [getSafeSupabase, showToast]);

  // Global Keyboard Shortcut for Command Palette (⌘K or ⌘F or Ctrl+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "f" || e.key === "K" || e.key === "F")) {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const activeCompany =
    companies.find((c) => c.company.id === activeCompanyId) || companies[0] || null;

  const hasModulePermission = useCallback(
    (module: AppModule, action: "read" | "write" | "delete" | "approve" = "read"): boolean => {
      if (!activeCompany) return false;
      if (
        activeCompany.membership.role === "owner" ||
        activeCompany.membership.role === "admin"
      ) {
        return true;
      }
      const perm = activeCompany.permissions.find((p) => p.module === module);
      if (!perm) return false;
      if (action === "read") return perm.can_read;
      if (action === "write") return perm.can_write;
      if (action === "delete") return perm.can_delete;
      return perm.can_approve;
    },
    [activeCompany]
  );

  const workspace = useWorkspace(activeCompany, supabaseUserId, hasModulePermission);
  const activeOperatingModel = workspace.summary?.operating_model || null;

  const activeRole = activeCompany?.membership.role || "";
  const currentUserWithRole = useMemo(
    () => ({ ...currentUser, role: activeRole }),
    [currentUser, activeRole]
  );

  return (
    <DashboardContext.Provider
      value={{
        ...workspace,
        currentUser: currentUserWithRole,
        isAuthenticated,
        isAuthLoading,
        supabaseUserId,
        updateProfile,
        login,
        signup,
        loginWithOAuth,
        resendConfirmation,
        requestPasswordReset,
        changePassword,
        logout,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authMode,
        setAuthMode,
        companies,
        activeCompany,
        setActiveCompanyId,
        refreshCompanies,
        isOnboardingOpen,
        setIsOnboardingOpen,
        myInvitations,
        isInvitationsOpen,
        setIsInvitationsOpen,
        answerInvitation,
        hasModulePermission,
        activeOperatingModel,
        activeTab,
        setActiveTab,
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
        mobileNavOpen,
        setMobileNavOpen,
        commandPaletteOpen,
        setCommandPaletteOpen,
        projectForm,
        setProjectForm,
        openProjectId,
        setOpenProjectId,
        taskForm,
        setTaskForm,
        isDownloadAppOpen,
        setIsDownloadAppOpen,
        timerState,
        toggleTimer,
        resetTimer,
        setTimerProject,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return context;
}
