import { Button, Menu, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconRefresh } from '@tabler/icons-react'
import { useCallback, useState, useSyncExternalStore } from 'react'
import { APP_VERSION } from '../../lib/appVersion'
import { isPwaUpdateWaiting, requestAppUpdate, subscribePwaWaiting } from '../../lib/pwaUpdate'

export function usePwaUpdateWaiting() {
  return useSyncExternalStore(subscribePwaWaiting, isPwaUpdateWaiting, () => false)
}

export function AppVersionText() {
  return (
    <Text size="xs" c="dimmed">
      Versión {APP_VERSION}
    </Text>
  )
}

export function useApplyAppUpdate() {
  const [pending, setPending] = useState(false)

  const apply = useCallback(async () => {
    if (pending) return
    setPending(true)
    try {
      const result = await requestAppUpdate()
      if (result === 'current') {
        notifications.show({
          title: 'Aplicación al día',
          message: `Ya está en la versión ${APP_VERSION}.`,
          color: 'teal',
        })
      } else if (result === 'failed') {
        notifications.show({
          title: 'No se pudo actualizar',
          message: 'Revise la conexión e intente de nuevo.',
          color: 'red',
        })
      }
    } finally {
      setPending(false)
    }
  }, [pending])

  return { pending, apply }
}

export function AppUpdateMenuItems() {
  const waiting = usePwaUpdateWaiting()
  const { pending, apply } = useApplyAppUpdate()

  return (
    <>
      <Menu.Label>Versión {APP_VERSION}</Menu.Label>
      <Menu.Item
        leftSection={<IconRefresh size={16} stroke={1.75} />}
        onClick={() => void apply()}
        disabled={pending}
      >
        {waiting ? 'Nueva versión — actualizar' : 'Actualizar app'}
      </Menu.Item>
    </>
  )
}

export function AppUpdateFooter() {
  const waiting = usePwaUpdateWaiting()
  const { pending, apply } = useApplyAppUpdate()

  return (
    <Button
      variant="subtle"
      size="compact-xs"
      c="dimmed"
      loading={pending}
      onClick={() => void apply()}
    >
      {waiting ? `Nueva versión — actualizar (${APP_VERSION})` : `Versión ${APP_VERSION} · Actualizar`}
    </Button>
  )
}
