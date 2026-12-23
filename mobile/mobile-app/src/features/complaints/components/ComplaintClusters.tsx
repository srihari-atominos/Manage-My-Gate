import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import complaintService from '../services/complaintService';

/** Admin view: problems that more than one resident is affected by. */
export function ComplaintClusters({ refreshKey }: { refreshKey?: unknown }) {
  const [clusters, setClusters] = useState<any[]>([]);

  useEffect(() => {
    let current = true;
    complaintService.getClusters()
      .then((res: any) => {
        const body = res?.data?.data ?? res?.data ?? res;
        if (current) setClusters(Array.isArray(body) ? body : []);
      })
      .catch(() => { if (current) setClusters([]); });
    return () => { current = false; };
  }, [refreshKey]);

  if (!clusters.length) return null;

  return (
    <View className="mx-4 my-2 gap-3 rounded-2xl border border-warning/40 bg-warning-soft p-4 tablet:mx-6">
      <Text className="text-base font-bold text-foreground">Same problem, many people</Text>
      {clusters.slice(0, 5).map((c) => (
        <View key={c.complaints[0].id}>
          <Text className="text-sm font-semibold text-foreground">{c.category}: {c.title}</Text>
          <Text className="text-xs text-muted-foreground">
            {c.affectedCount} affected · {c.complaints.map((x: any) => x.complaintNumber).join(', ')}
          </Text>
          {c.likelyCommonCause ? (
            <Text className="text-xs font-semibold text-foreground">Check for one common cause before sending separate technicians.</Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}
