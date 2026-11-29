import { create } from 'zustand'

export type SyncStatus =
  | 'not-configured'
  | 'idle'
  | 'syncing'
  | 'error'
  | 'offline'

type SyncState = {
  status: SyncStatus
  pending: number
  lastSyncedAt: string | null
  error: string | null
  setStatus: (status: SyncStatus) => void
  setPending: (pending: number) => void
  setError: (error: string | null) => void
  setLastSyncedAt: (at: string | null) => void
  markSynced: (at: string) => void
}

export const useSyncStore = create<SyncState>((set) => ({
  status: 'not-configured',
  pending: 0,
  lastSyncedAt: null,
  error: null,
  setStatus: (status) => set({ status }),
  setPending: (pending) => set({ pending }),
  setError: (error) => set({ error }),
  setLastSyncedAt: (at) => set({ lastSyncedAt: at }),
  markSynced: (at) =>
    set({ status: 'idle', lastSyncedAt: at, error: null }),
}))
