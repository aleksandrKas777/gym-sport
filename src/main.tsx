import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import './app/styles/global.css'
import { router } from './app/router'
import { requestPersistentStorage } from '@/lib/db/db'
import { refreshSyncState } from '@/lib/sync/engine'

const start = async (): Promise<void> => {
  if (typeof Temporal === 'undefined') {
    await import('temporal-polyfill/global')
  }

  void requestPersistentStorage()
  void refreshSyncState()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )
}

void start()
