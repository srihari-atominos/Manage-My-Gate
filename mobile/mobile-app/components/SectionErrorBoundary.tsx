import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { router, usePathname } from 'expo-router';
import { AlertTriangle } from 'lucide-react-native';
import { reportCrash } from '@/src/services/crashReporter';

/**
 * Error screen for one section of the app (visitors, billing, ...). A crash in one section shows
 * this inside that section only; the user can retry it or go home while the rest of the app keeps
 * working. The crash is reported to the server.
 */
export function SectionErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  const pathname = usePathname();
  useEffect(() => {
    reportCrash(error, { screen: pathname, source: 'section', fatal: false });
  }, [error, pathname]);

  return (
    <View className="flex-1 items-center justify-center p-6 bg-background">
      <View className="w-14 h-14 rounded-2xl bg-destructive/10 border border-destructive/20 items-center justify-center mb-4">
        <AlertTriangle size={28} color="#DC2626" />
      </View>
      <Text className="text-lg font-bold text-foreground text-center mb-1">This section hit a problem</Text>
      <Text className="text-xs text-muted-foreground text-center mb-6 leading-relaxed max-w-xs">
        Your information is safe. The issue has been reported to the Nahom team.
      </Text>
      <View className="flex-row items-center gap-3 w-full max-w-xs">
        <TouchableOpacity
          onPress={retry}
          className="flex-1 py-2.5 rounded-xl bg-primary items-center justify-center active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Try again"
        >
          <Text className="text-xs font-bold text-primary-foreground">Try Again</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.replace('/(resident)/dashboard' as any)}
          className="flex-1 py-2.5 rounded-xl bg-secondary border border-border items-center justify-center active:opacity-80"
          accessibilityRole="button"
          accessibilityLabel="Go to home"
        >
          <Text className="text-xs font-bold text-foreground">Go Home</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default SectionErrorBoundary;
