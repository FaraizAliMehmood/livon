import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation } from '@tanstack/react-query';
import createContextHook from '@nkzw/create-context-hook';

const AGENTS_KEY = '@topup_agents';
const HISTORY_KEY = '@coin_transfer_history';

export type CoinOpType = 'transfer' | 'add' | 'deduct';

export interface TopUpAgent {
  id: string;
  userId: string;
  name: string;
  password: string;
  createdAt: number;
  isActive: boolean;
  totalDeposited: number;
}

export interface CoinTransferRecord {
  id: string;
  type: CoinOpType;
  agentId?: string;
  agentName?: string;
  fromUserId?: string;
  fromUserName?: string;
  toUserId: string;
  toUserName: string;
  amount: number;
  note?: string;
  timestamp: number;
  dateStr: string;
  timeStr: string;
}

function makePassword(): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 8; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}

function fmtDate(ts: number): { dateStr: string; timeStr: string } {
  const d = new Date(ts);
  const dateStr = d.toLocaleDateString();
  const timeStr = d.toLocaleTimeString();
  return { dateStr, timeStr };
}

export const [CoinTransferProvider, useCoinTransfer] = createContextHook(() => {
  const [agents, setAgents] = useState<TopUpAgent[]>([]);
  const [history, setHistory] = useState<CoinTransferRecord[]>([]);
  const agentsLoadedRef = useRef<boolean>(false);
  const historyLoadedRef = useRef<boolean>(false);

  const agentsQuery = useQuery({
    queryKey: ['topup-agents'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(AGENTS_KEY);
      if (stored) {
        console.log('[CoinTransfer] agents loaded');
        return JSON.parse(stored) as TopUpAgent[];
      }
      return [] as TopUpAgent[];
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });

  const historyQuery = useQuery({
    queryKey: ['coin-transfer-history'],
    queryFn: async () => {
      const stored = await AsyncStorage.getItem(HISTORY_KEY);
      if (stored) {
        console.log('[CoinTransfer] history loaded');
        return JSON.parse(stored) as CoinTransferRecord[];
      }
      return [] as CoinTransferRecord[];
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
  });

  useEffect(() => {
    if (agentsQuery.data && !agentsLoadedRef.current) {
      agentsLoadedRef.current = true;
      setAgents(agentsQuery.data);
    }
  }, [agentsQuery.data]);

  useEffect(() => {
    if (historyQuery.data && !historyLoadedRef.current) {
      historyLoadedRef.current = true;
      setHistory(historyQuery.data);
    }
  }, [historyQuery.data]);

  const saveAgentsMutation = useMutation({
    mutationFn: async (next: TopUpAgent[]) => {
      await AsyncStorage.setItem(AGENTS_KEY, JSON.stringify(next));
      return next;
    },
  });

  const saveHistoryMutation = useMutation({
    mutationFn: async (next: CoinTransferRecord[]) => {
      await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    },
  });

  const { mutate: persistAgents } = saveAgentsMutation;
  const { mutate: persistHistory } = saveHistoryMutation;

  const updateAgents = useCallback((updater: (prev: TopUpAgent[]) => TopUpAgent[]) => {
    setAgents(prev => {
      const next = updater(prev);
      persistAgents(next);
      return next;
    });
  }, [persistAgents]);

  const updateHistory = useCallback((updater: (prev: CoinTransferRecord[]) => CoinTransferRecord[]) => {
    setHistory(prev => {
      const next = updater(prev);
      persistHistory(next);
      return next;
    });
  }, [persistHistory]);

  const addAgent = useCallback((input: { userId: string; name: string }): TopUpAgent => {
    const password = makePassword();
    const agent: TopUpAgent = {
      id: `agent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: input.userId.trim(),
      name: input.name.trim(),
      password,
      createdAt: Date.now(),
      isActive: true,
      totalDeposited: 0,
    };
    updateAgents(prev => [agent, ...prev]);
    console.log('[CoinTransfer] agent added', agent.id, agent.name);
    return agent;
  }, [updateAgents]);

  const removeAgent = useCallback((agentId: string) => {
    updateAgents(prev => prev.filter(a => a.id !== agentId));
  }, [updateAgents]);

  const regeneratePassword = useCallback((agentId: string): string => {
    const password = makePassword();
    updateAgents(prev => prev.map(a => a.id === agentId ? { ...a, password } : a));
    return password;
  }, [updateAgents]);

  const toggleAgentActive = useCallback((agentId: string) => {
    updateAgents(prev => prev.map(a => a.id === agentId ? { ...a, isActive: !a.isActive } : a));
  }, [updateAgents]);

  const verifyAgentPassword = useCallback((userId: string, password: string): TopUpAgent | null => {
    const agent = agents.find(a => a.userId === userId.trim() && a.password === password.trim() && a.isActive);
    return agent ?? null;
  }, [agents]);

  const recordOperation = useCallback((input: Omit<CoinTransferRecord, 'id' | 'timestamp' | 'dateStr' | 'timeStr'>): CoinTransferRecord => {
    const ts = Date.now();
    const { dateStr, timeStr } = fmtDate(ts);
    const rec: CoinTransferRecord = {
      ...input,
      id: `tx_${ts}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: ts,
      dateStr,
      timeStr,
    };
    updateHistory(prev => [rec, ...prev]);
    if (input.agentId && input.type === 'transfer') {
      updateAgents(prev => prev.map(a => a.id === input.agentId ? { ...a, totalDeposited: a.totalDeposited + input.amount } : a));
    }
    console.log('[CoinTransfer] recorded', rec.type, rec.amount, '->', rec.toUserId);
    return rec;
  }, [updateHistory, updateAgents]);

  const deleteRecord = useCallback((recordId: string) => {
    updateHistory(prev => prev.filter(r => r.id !== recordId));
  }, [updateHistory]);

  const deleteRecordsByDate = useCallback((dateStr: string) => {
    updateHistory(prev => prev.filter(r => r.dateStr !== dateStr));
  }, [updateHistory]);

  const totalsForUser = useCallback((userId: string): { received: number; spent: number; net: number } => {
    let received = 0;
    let spent = 0;
    for (const r of history) {
      if (r.toUserId === userId) {
        if (r.type === 'deduct') spent += r.amount;
        else received += r.amount;
      }
      if (r.fromUserId === userId) spent += r.amount;
    }
    return { received, spent, net: received - spent };
  }, [history]);

  return useMemo(() => ({
    agents,
    history,
    addAgent,
    removeAgent,
    regeneratePassword,
    toggleAgentActive,
    verifyAgentPassword,
    recordOperation,
    deleteRecord,
    deleteRecordsByDate,
    totalsForUser,
    isLoading: agentsQuery.isLoading || historyQuery.isLoading,
  }), [
    agents, history,
    addAgent, removeAgent, regeneratePassword, toggleAgentActive,
    verifyAgentPassword, recordOperation, deleteRecord, deleteRecordsByDate,
    totalsForUser, agentsQuery.isLoading, historyQuery.isLoading,
  ]);
});
