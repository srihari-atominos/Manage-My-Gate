import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import complaintService from '../services/complaintService';

const unwrap = (res: any): any[] => {
  const body = res?.data?.data ?? res?.data ?? res;
  return Array.isArray(body) ? body : [];
};

/** While a resident types, shows matching open complaints so they can say "me too" instead of filing again. */
export function SimilarComplaints({ title, category }: { title: string; category: string }) {
  const [matches, setMatches] = useState<any[]>([]);

  useEffect(() => {
    let current = true;
    if (title.trim().length < 5) {
      setMatches([]);
      return;
    }
    const timer = setTimeout(() => {
      complaintService.findSimilar(title.trim(), category)
        .then((res) => { if (current) setMatches(unwrap(res)); })
        .catch(() => { if (current) setMatches([]); });
    }, 600);
    return () => { current = false; clearTimeout(timer); };
  }, [title, category]);

  const join = async (id: string) => {
    try {
      await complaintService.meToo(id);
      setMatches((prev) => prev.map((m) => (m.id === id ? { ...m, joined: true, affectedCount: m.affectedCount + 1 } : m)));
    } catch {
      // The button stays available to try again.
    }
  };

  if (!matches.length) return null;

  return (
    <View className="mb-4 gap-3 rounded-2xl border border-warning/40 bg-warning-soft p-4">
      <Text className="text-base font-bold text-foreground">Already reported?</Text>
      {matches.map((m) => (
        <View key={m.id} className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1">
            <Text className="text-sm font-semibold text-foreground">{m.title}</Text>
            <Text className="text-xs text-muted-foreground">{m.status} · {m.affectedCount} affected</Text>
          </View>
          <Button size="sm" variant="secondary" disabled={m.joined} onPress={() => join(m.id)}>
            {m.joined ? 'Added' : 'Me too'}
          </Button>
        </View>
      ))}
    </View>
  );
}
