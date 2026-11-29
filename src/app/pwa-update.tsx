import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { toast } from 'sonner'

export const PwaUpdate = () => {
  const prompted = useRef(false)
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      window.setInterval(() => {
        void registration.update()
      }, 60 * 60 * 1000)
    },
  })

  useEffect(() => {
    if (!needRefresh || prompted.current) return
    prompted.current = true
    toast('Доступна новая версия', {
      description: 'Обнови приложение, чтобы получить изменения.',
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: 'Обновить',
        onClick: () => {
          void updateServiceWorker(true)
        },
      },
    })
  }, [needRefresh, updateServiceWorker])

  return null
}
