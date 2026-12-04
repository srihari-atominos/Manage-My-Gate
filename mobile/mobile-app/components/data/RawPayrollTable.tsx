import React from 'react';
import { View, ScrollView } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '../../lib/utils';

export interface PayrollRow {
  id: string;
  employeeId: string;
  baseSalary: number;
  deductions: number;
  bonus: number;
  netPay: number;
}

export interface RawPayrollTableProps {
  data: PayrollRow[];
  className?: string;
}

export const RawPayrollTable = ({ data, className }: RawPayrollTableProps) => {
  return (
    <View className={cn('rounded-2xl border border-border/60 bg-card overflow-hidden shadow-xs', className)}>
      <ScrollView horizontal bounces={false} showsHorizontalScrollIndicator={false}>
        <View>
          {/* Header */}
          <View className="flex-row border-b border-border bg-muted px-4 py-3">
            <View className="w-24"><Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">ID</Text></View>
            <View className="w-32"><Text className="text-micro font-bold uppercase tracking-widest text-muted-foreground">EMP_ID</Text></View>
            <View className="w-24"><Text className="text-end text-micro font-bold uppercase tracking-widest text-muted-foreground">BASE</Text></View>
            <View className="w-24"><Text className="text-end text-micro font-bold uppercase tracking-widest text-muted-foreground">DEDUCT</Text></View>
            <View className="w-24"><Text className="text-end text-micro font-bold uppercase tracking-widest text-muted-foreground">BONUS</Text></View>
            <View className="w-32"><Text className="text-end text-micro font-bold uppercase tracking-widest text-muted-foreground">NET</Text></View>
          </View>
          
          {/* Rows */}
          {data.map((row) => (
            <View key={row.id} className="flex-row border-b border-border/60 px-4 py-3">
              <View className="w-24"><Text className="font-mono text-xs text-foreground">{row.id}</Text></View>
              <View className="w-32"><Text className="font-mono text-xs text-foreground">{row.employeeId}</Text></View>
              <View className="w-24"><Text className="text-end font-mono text-xs text-foreground">{row.baseSalary}</Text></View>
              <View className="w-24"><Text className="text-end font-mono text-xs text-foreground">{row.deductions}</Text></View>
              <View className="w-24"><Text className="text-end font-mono text-xs text-foreground">{row.bonus}</Text></View>
              <View className="w-32"><Text className="text-end font-mono text-xs font-bold text-foreground">{row.netPay}</Text></View>
            </View>
          ))}
          {data.length === 0 && (
            <View className="p-4 items-center">
              <Text className="text-sm text-muted-foreground">0</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};
