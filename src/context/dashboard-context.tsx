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
import {
  Project,
  Task,
  TeamMember,
  Activity,
  Reminder,
  NotificationItem,
  KPIStat,
  AnalyticsDataPoint,
  UserProfile,
  CalendarEvent,
} from "@/types/dashboard";
import {
  INITIAL_PROJECTS,
  INITIAL_TASKS,
  INITIAL_TEAM,
  INITIAL_KPIS,
  INITIAL_REMINDERS,
  INITIAL_ACTIVITIES,
  INITIAL_NOTIFICATIONS,
  INITIAL_CALENDAR_EVENTS,
  ANALYTICS_DATA_7D,
  ANALYTICS_DATA_30D,
  ANALYTICS_DATA_90D,
} from "@/data/mock-data";
import { getRealDateOffset } from "@/lib/utils";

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
  projectsCount: 0,
  tasksCompleted: 0,
};

function initialsOf(name: string): string {
  return name.split(" ").filter(Boolean).map((part) => part[0]).join("").toUpperCase().slice(0, 2) || "AU";
}

interface DashboardContextType {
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

  // Search & Filters
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  activeTimeframe: "7d" | "30d" | "90d";
  setActiveTimeframe: (tf: "7d" | "30d" | "90d") => void;

  // Data & Collections
  projects: Project[];
  tasks: Task[];
  team: TeamMember[];
  reminders: Reminder[];
  activities: Activity[];
  notifications: NotificationItem[];
  kpis: KPIStat[];
  analyticsData: AnalyticsDataPoint[];
  calendarEvents: CalendarEvent[];

  // Data Mutation Handlers
  addProject: (newProj: Omit<Project, "id" | "progress" | "team"> & { teamMembers?: string[] }) => void;
  addTask: (newTask: Omit<Task, "id" | "completed">) => void;
  toggleTask: (taskId: string) => void;
  addTeamMember: (newMember: Omit<TeamMember, "id" | "lastActive" | "status" | "initials">) => void;
  markNotificationAsRead: (notifId: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteProject: (id: string) => void;
  addCalendarEvent: (event: Omit<CalendarEvent, "id">) => void;

  // Modals & Palettes
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  isNewProjectOpen: boolean;
  setIsNewProjectOpen: (open: boolean) => void;
  isNewTaskOpen: boolean;
  setIsNewTaskOpen: (open: boolean) => void;
  isImportOpen: boolean;
  setIsImportOpen: (open: boolean) => void;
  isAddMemberOpen: boolean;
  setIsAddMemberOpen: (open: boolean) => void;
  isDownloadAppOpen: boolean;
  setIsDownloadAppOpen: (open: boolean) => void;

  // Live Time Tracker
  timerState: {
    isRunning: boolean;
    seconds: number;
    activeProject: string;
    todayTrackedSeconds: number;
    weeklyGoalSeconds: number;
  };
  toggleTimer: () => void;
  resetTimer: () => void;
  setTimerProject: (projectName: string) => void;

  // Computed Metrics
  overallProgress: number;
  completedProjectsCount: number;
  runningProjectsCount: number;
  pendingProjectsCount: number;
  unreadNotificationsCount: number;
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

  // Navigation
  const [activeTab, setActiveTab] = useState<string>("Dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTimeframe, setActiveTimeframe] = useState<"7d" | "30d" | "90d">("7d");

  // Core Data State
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS);
  const [team, setTeam] = useState<TeamMember[]>(INITIAL_TEAM);
  const [reminders, setReminders] = useState<Reminder[]>(INITIAL_REMINDERS);
  const [activities, setActivities] = useState<Activity[]>(INITIAL_ACTIVITIES);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(INITIAL_CALENDAR_EVENTS);

  // Modals
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [isNewProjectOpen, setIsNewProjectOpen] = useState<boolean>(false);
  const [isNewTaskOpen, setIsNewTaskOpen] = useState<boolean>(false);
  const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState<boolean>(false);
  const [isDownloadAppOpen, setIsDownloadAppOpen] = useState<boolean>(false);

  // Time Tracker State
  const [timerState, setTimerState] = useState({
    isRunning: true,
    seconds: 5048,
    activeProject: "Website redesign",
    todayTrackedSeconds: 20520, // 5h 42m
    weeklyGoalSeconds: 115200, // 32h of 40h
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
      ]);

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
        setIsOnboardingOpen(true);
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
      if (typeof window !== "undefined") {
        window.localStorage.setItem("astro_active_company_id", companyId);
      }
    },
    []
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

  // Handlers
  const addProject = useCallback(
    (newProj: Omit<Project, "id" | "progress" | "team"> & { teamMembers?: string[] }) => {
      const assignedTeam = (newProj.teamMembers || [])
        .map((id) => team.find((t) => t.id === id))
        .filter(Boolean) as TeamMember[];

      const project: Project = {
        id: `p-${Date.now()}`,
        name: newProj.name,
        category: newProj.category || "General",
        status: newProj.status || "Planning",
        progress: 0,
        dueDate: newProj.dueDate || getRealDateOffset(10),
        iconBg: newProj.iconBg || "bg-emerald-500",
        iconType: newProj.iconType || "sparkles",
        team: assignedTeam.length > 0 ? assignedTeam : [team[0]],
        priority: newProj.priority || "Medium",
        budget: newProj.budget || "$10,000",
        description: newProj.description || "",
      };

      setProjects((prev) => [project, ...prev]);

      const newActivity: Activity = {
        id: `act-${Date.now()}`,
        userId: currentUser.id,
        userName: currentUser.name,
        userAvatarBg: "bg-emerald-600 text-white",
        userInitials: currentUser.initials,
        action: "created project",
        target: project.name,
        timestamp: new Date().toISOString(),
        timeAgo: "Just now",
        type: "project",
      };
      setActivities((prev) => [newActivity, ...prev]);
    },
    [team, currentUser]
  );

  const addTask = useCallback(
    (newTask: Omit<Task, "id" | "completed">) => {
      const task: Task = {
        id: `tsk-${Date.now()}`,
        title: newTask.title,
        projectId: newTask.projectId,
        projectName: newTask.projectName,
        assignee: newTask.assignee,
        status: newTask.status,
        priority: newTask.priority,
        dueDate: newTask.dueDate,
        completed: false,
      };

      setTasks((prev) => [task, ...prev]);

      const newActivity: Activity = {
        id: `act-${Date.now()}`,
        userId: task.assignee.id,
        userName: task.assignee.name,
        userAvatarBg: task.assignee.avatarBg,
        userInitials: task.assignee.initials,
        action: "created new task",
        target: task.title,
        timestamp: new Date().toISOString(),
        timeAgo: "Just now",
        type: "task",
      };
      setActivities((prev) => [newActivity, ...prev]);
    },
    []
  );

  const toggleTask = useCallback((taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === taskId) {
          const nextCompleted = !t.completed;
          return {
            ...t,
            completed: nextCompleted,
            status: nextCompleted ? "Done" : "In Progress",
          };
        }
        return t;
      })
    );
  }, []);

  const addTeamMember = useCallback(
    (newMember: Omit<TeamMember, "id" | "lastActive" | "status" | "initials">) => {
      const initials = newMember.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

      const member: TeamMember = {
        id: `tm-${Date.now()}`,
        name: newMember.name,
        role: newMember.role,
        email: newMember.email,
        avatarBg: newMember.avatarBg || "bg-emerald-100 text-emerald-800",
        initials: initials || "TM",
        status: "online",
        currentActivity: newMember.currentActivity || "Joined the workspace",
        lastActive: "Just now",
        completedTasks: 0,
      };

      setTeam((prev) => [...prev, member]);
    },
    []
  );

  const markNotificationAsRead = useCallback((notifId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
  }, []);

  const markAllNotificationsAsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const deleteProject = useCallback((id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const addCalendarEvent = useCallback((event: Omit<CalendarEvent, "id">) => {
    const newEvent: CalendarEvent = {
      id: `ev-${Date.now()}`,
      ...event,
    };
    setCalendarEvents((prev) => [newEvent, ...prev]);
  }, []);

  // Computed Metrics
  const completedProjectsCount = projects.filter((p) => p.status === "Completed").length;
  const runningProjectsCount = projects.filter((p) => p.status === "In Progress" || p.status === "In Review").length;
  const pendingProjectsCount = projects.filter((p) => p.status === "Planning" || p.status === "Overdue").length;

  const totalProgressSum = projects.reduce((acc, p) => acc + p.progress, 0);
  const overallProgress = projects.length > 0 ? Math.round(totalProgressSum / projects.length) : 41;

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const kpis: KPIStat[] = [
    {
      id: "kpi-1",
      label: "Total Projects",
      value: projects.length,
      change: `+${projects.length > 20 ? 5 : 2}`,
      changeText: "Increased from last month",
      trend: "up",
      isPrimary: true,
    },
    {
      id: "kpi-2",
      label: "Ended Projects",
      value: completedProjectsCount,
      change: `+${completedProjectsCount > 5 ? 6 : 1}`,
      changeText: "Increased from last month",
      trend: "up",
    },
    {
      id: "kpi-3",
      label: "Running Projects",
      value: runningProjectsCount,
      change: `+${runningProjectsCount > 5 ? 2 : 0}`,
      changeText: "Increased from last month",
      trend: "up",
    },
    {
      id: "kpi-4",
      label: "Pending Project",
      value: pendingProjectsCount,
      change: "On Discuss",
      changeText: "Requires review",
      trend: "neutral",
    },
  ];

  const analyticsData =
    activeTimeframe === "7d"
      ? ANALYTICS_DATA_7D
      : activeTimeframe === "30d"
      ? ANALYTICS_DATA_30D
      : ANALYTICS_DATA_90D;

  const activeCompany =
    companies.find((c) => c.company.id === activeCompanyId) || companies[0] || null;

  const activeOperatingModel: OperatingModel | null =
    activeCompany?.company.settings?.operating_model || null;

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

  const activeRole = activeCompany?.membership.role || "";
  const currentUserWithRole = useMemo(
    () => ({ ...currentUser, role: activeRole }),
    [currentUser, activeRole]
  );

  return (
    <DashboardContext.Provider
      value={{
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
        hasModulePermission,
        activeOperatingModel,
        activeTab,
        setActiveTab,
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
        mobileNavOpen,
        setMobileNavOpen,
        searchQuery,
        setSearchQuery,
        activeTimeframe,
        setActiveTimeframe,
        projects,
        tasks,
        team,
        reminders,
        activities,
        notifications,
        kpis,
        analyticsData,
        calendarEvents,
        addProject,
        addTask,
        toggleTask,
        addTeamMember,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        deleteProject,
        addCalendarEvent,
        commandPaletteOpen,
        setCommandPaletteOpen,
        isNewProjectOpen,
        setIsNewProjectOpen,
        isNewTaskOpen,
        setIsNewTaskOpen,
        isImportOpen,
        setIsImportOpen,
        isAddMemberOpen,
        setIsAddMemberOpen,
        isDownloadAppOpen,
        setIsDownloadAppOpen,
        timerState,
        toggleTimer,
        resetTimer,
        setTimerProject,
        overallProgress,
        completedProjectsCount,
        runningProjectsCount,
        pendingProjectsCount,
        unreadNotificationsCount,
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
