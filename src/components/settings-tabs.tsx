"use client";

import * as React from "react";
import { SlidersHorizontal, User } from "lucide-react";

import { useI18n } from "@/components/i18n-provider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface SettingsTabsProps {
  defaultTab?: "profile" | "app";
  profileContent: React.ReactNode;
  appContent: React.ReactNode;
}

/**
 * Separates Profile settings (avatar, display name, accent color, account)
 * from App settings (theme, data export).
 */
export function SettingsTabs({
  defaultTab = "profile",
  profileContent,
  appContent,
}: SettingsTabsProps) {
  const { dict } = useI18n();

  return (
    <Tabs key={defaultTab} defaultValue={defaultTab} className="space-y-6">
      <TabsList className="grid w-full max-w-sm grid-cols-2">
        <TabsTrigger value="profile" className="gap-1.5">
          <User className="size-4" aria-hidden="true" />
          <span>{dict.settings.profileTab}</span>
        </TabsTrigger>
        <TabsTrigger value="app" className="gap-1.5">
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          <span>{dict.settings.appTab}</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="profile" className="space-y-6">
        {profileContent}
      </TabsContent>

      <TabsContent value="app" className="space-y-6">
        {appContent}
      </TabsContent>
    </Tabs>
  );
}
