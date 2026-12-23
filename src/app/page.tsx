"use client";

import React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { TopHeader } from "@/components/layout/top-header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { KPIStatCards } from "@/components/dashboard/kpi-stat-cards";
import { ProjectAnalytics } from "@/components/dashboard/project-analytics";
import { RemindersCard } from "@/components/dashboard/reminders-card";
import { ProjectProgress } from "@/components/dashboard/project-progress";
import { ProjectList } from "@/components/dashboard/project-list";
import { TeamCollaboration } from "@/components/dashboard/team-collaboration";
import { TimeTracker } from "@/components/dashboard/time-tracker";
import { ActivityFeed } from "@/components/dashboard/activity-feed";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { BranchPerformance } from "@/components/dashboard/branch-performance";
import { WorkspaceGate } from "@/components/ui/workspace-state";

import { ProjectsView } from "@/components/views/projects-view";
import { TasksView } from "@/components/views/tasks-view";
import { CalendarView } from "@/components/views/calendar-view";
import { ProfileView } from "@/components/views/profile-view";
import { AnalyticsView } from "@/components/views/analytics-view";
import { TeamView } from "@/components/views/team-view";
import { CatalogView } from "@/components/views/catalog-view";
import { OrdersView } from "@/components/views/orders-view";
import { FinanceView } from "@/components/views/finance-view";
import { IntegrationsView } from "@/components/views/integrations-view";

import { ProjectFormModal } from "@/components/modals/project-form-modal";
import { ProjectDetailsModal } from "@/components/modals/project-details-modal";
import { TaskFormModal } from "@/components/modals/task-form-modal";
import { InvitationsModal } from "@/components/modals/invitations-modal";
import { DownloadAppModal } from "@/components/modals/download-app-modal";
import { AuthModal } from "@/components/modals/auth-modal";
import { OnboardingModal } from "@/components/modals/onboarding-modal";
import { CommandPalette } from "@/components/ui/command-palette";
import { useDashboard } from "@/context/dashboard-context";

export default function DashboardPage() {
  const { activeTab, activeCompany, isAuthLoading } = useDashboard();

  if (isAuthLoading) {
    return (
      <div role="status" className="min-h-screen flex items-center justify-center text-sm text-neutral-500">
        Loading your workspace…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7F6] dark:bg-[#0B110E] text-neutral-900 dark:text-neutral-100 flex transition-colors duration-200">
      {/* Left Vertical Sidebar */}
      <Sidebar />

      {/* Mobile Drawer Navigation */}
      <MobileNav />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Floating Top Header */}
        <TopHeader />

        {/* Dashboard Main Workspace */}
        {/* The key rebuilds every view when the business changes, so nothing
            loaded for the previous one can stay on screen or arrive late. */}
        <main
          key={activeCompany?.company.id || "no-company"}
          className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto space-y-6"
        >
          {activeTab === "Dashboard" && (
            <div className="space-y-6 animate-fade-in">
              {/* Dashboard Greeting Header with CTA Buttons */}
              <DashboardHeader />

              <WorkspaceGate>
              <div className="space-y-6">
              {/* Key numbers, chosen for the type of business */}
              <KPIStatCards />

              {/* Main Grid: 3-column / 2-row layout matching reference */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
                {/* Column 1 (Left): Project Analytics & Team Collaboration */}
                <div className="lg:col-span-5 space-y-5 flex flex-col justify-between">
                  <ProjectAnalytics />
                  <TeamCollaboration />
                </div>

                {/* Column 2 (Middle): Reminders & Project Progress */}
                <div className="lg:col-span-3 space-y-5 flex flex-col justify-between">
                  <RemindersCard />
                  <ProjectProgress />
                </div>

                {/* Column 3 (Right): Project List & Time Tracker */}
                <div className="lg:col-span-4 space-y-5 flex flex-col justify-between">
                  <ProjectList />
                  <TimeTracker />
                </div>
              </div>

              {/* Bottom Row: Activity Feed & Quick Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
                <div className="lg:col-span-7">
                  <ActivityFeed />
                </div>
                <div className="lg:col-span-5 space-y-5">
                  <BranchPerformance />
                  <QuickActions />
                </div>
              </div>
              </div>
              </WorkspaceGate>
            </div>
          )}

          {activeTab === "Profile" && <ProfileView />}
          {activeTab === "Catalog" && <CatalogView />}
          {activeTab === "Orders" && <OrdersView />}
          {activeTab === "Finance" && <FinanceView />}
          {activeTab === "Integrations" && <IntegrationsView />}
          {activeTab === "Calendar" && <CalendarView />}
          {activeTab === "Projects" && <ProjectsView />}
          {activeTab === "Tasks" && <TasksView />}
          {activeTab === "Analytics" && <AnalyticsView />}
          {activeTab === "Team" && <TeamView />}
          {activeTab === "Settings" && <ProfileView />}
          {activeTab === "Help" && <TeamView />}
        </main>
      </div>

      {/* Global Interactive Modals */}
      <ProjectFormModal />
      <ProjectDetailsModal />
      <TaskFormModal />
      <InvitationsModal />
      <DownloadAppModal />
      <AuthModal />
      <OnboardingModal />
      <CommandPalette />
    </div>
  );
}
