import { Box, Button, Card, Checkbox, Group, Modal, Stack, Table, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Fragment, useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { RolePermissionMatrix } from '../../../api/types'
import { PageHeader } from '../../../components/shared/PageHeader'
import { FeatureCodes, ROLE_LABELS } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'
import { dirtyRoles, rolesLosingPermissions } from '../rolePermissionDraft'

function roleLabel(name: string): string {
  return ROLE_LABELS[name] ?? name
}

export function RolePermissionsPage() {
  const queryClient = useQueryClient()
  const canEdit = useAuthStore((s) => s.hasPermission(FeatureCodes.organizationRoles))
  const [confirmOpen, setConfirmOpen] = useState(false)

  const matrixQuery = useQuery({
    queryKey: ['rolePermissions'],
    queryFn: async () => {
      const { data } = await api.get<RolePermissionMatrix>('/api/role-permissions')
      return data
    },
  })

  const [draft, setDraft] = useState<Record<string, Set<string>>>({})

  const effectiveDraft = useMemo(() => {
    const matrix = matrixQuery.data
    if (!matrix) return draft

    const next: Record<string, Set<string>> = { ...draft }
    for (const role of matrix.roles) {
      if (!next[role.id]) {
        next[role.id] = new Set(role.featureCodes)
      }
    }
    return next
  }, [draft, matrixQuery.data])

  const changedRoles = useMemo(
    () => dirtyRoles(matrixQuery.data?.roles ?? [], effectiveDraft),
    [effectiveDraft, matrixQuery.data?.roles],
  )
  const losingRoles = useMemo(
    () => rolesLosingPermissions(matrixQuery.data?.roles ?? [], effectiveDraft),
    [effectiveDraft, matrixQuery.data?.roles],
  )

  const saveMutation = useMutation({
    mutationFn: async () => {
      const rolesToSave = dirtyRoles(matrixQuery.data?.roles ?? [], effectiveDraft)
      const saved: string[] = []
      for (const role of rolesToSave) {
        try {
          await api.put(`/api/role-permissions/${role.id}`, {
            featureCodes: [...(effectiveDraft[role.id] ?? [])],
          })
          saved.push(role.id)
        } catch (err) {
          const error = err as Error & { savedRoleIds?: string[]; failedRoleLabel?: string }
          error.savedRoleIds = saved
          error.failedRoleLabel = roleLabel(role.name)
          throw error
        }
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['rolePermissions'] })
      setDraft({})
      setConfirmOpen(false)
      notifications.show({ title: 'Guardado', message: 'Permisos actualizados', color: 'teal' })
    },
    onError: async (err) => {
      const savedRoleIds = (err as { savedRoleIds?: string[] }).savedRoleIds ?? []
      if (savedRoleIds.length > 0) {
        await queryClient.invalidateQueries({ queryKey: ['rolePermissions'] })
      }
      const failedLabel = (err as { failedRoleLabel?: string }).failedRoleLabel
      const prefix = failedLabel ? `${failedLabel}: ` : ''
      notifications.show({
        title: 'Error',
        message: savedRoleIds.length
          ? `${prefix}${getApiErrorMessage(err)}. Algunos roles sí se guardaron; revise y vuelva a guardar.`
          : `${prefix}${getApiErrorMessage(err)}`,
        color: 'red',
      })
    },
  })

  const features = matrixQuery.data?.features ?? []
  const roles = matrixQuery.data?.roles ?? []
  const modules = [...new Set(features.map((f) => f.module))]
  const canSave = canEdit && changedRoles.length > 0 && !saveMutation.isPending

  const toggle = (roleId: string, code: string, checked: boolean) => {
    setDraft((prev) => {
      const base = new Set(prev[roleId] ?? effectiveDraft[roleId] ?? [])
      if (checked) base.add(code)
      else base.delete(code)
      return { ...prev, [roleId]: base }
    })
  }

  const requestSave = () => {
    if (!canSave) return
    if (losingRoles.length > 0) {
      setConfirmOpen(true)
      return
    }
    saveMutation.mutate()
  }

  return (
    <Stack gap="md">
      <PageHeader
        title="Roles y permisos"
        description="Asigne qué módulos puede usar cada rol. Los cambios aplican en el próximo inicio de sesión."
        actions={
          canEdit ? (
            <Button
              onClick={requestSave}
              disabled={!canSave}
              loading={saveMutation.isPending}
            >
              Guardar
            </Button>
          ) : null
        }
      />

      {!canEdit && (
        <Text size="sm" c="orange">
          Solo lectura: no tiene permiso para modificar roles.
        </Text>
      )}

      <Card withBorder padding="md" radius="md">
        {matrixQuery.isLoading ? (
          <Text size="sm" c="dimmed">
            Cargando…
          </Text>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <Table striped highlightOnHover withTableBorder>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Módulo / función</Table.Th>
                  {roles.map((role) => (
                    <Table.Th key={role.id} ta="center" style={{ minWidth: 120 }}>
                      {roleLabel(role.name)}
                    </Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {modules.map((module) => (
                  <Fragment key={module}>
                    <Table.Tr>
                      <Table.Td colSpan={roles.length + 1}>
                        <Text fw={600} size="sm">
                          {module}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                    {features
                      .filter((f) => f.module === module)
                      .map((feature) => (
                        <Table.Tr key={feature.id}>
                          <Table.Td>
                            <Text size="sm">{feature.name}</Text>
                            <Text size="xs" c="dimmed">
                              {feature.code}
                            </Text>
                          </Table.Td>
                          {roles.map((role) => {
                            const checked = effectiveDraft[role.id]?.has(feature.code) ?? false
                            return (
                              <Table.Td key={role.id}>
                                <Box display="flex" style={{ justifyContent: 'center' }}>
                                  <Checkbox
                                    checked={checked}
                                    disabled={!canEdit}
                                    onChange={(e) =>
                                      toggle(role.id, feature.code, e.currentTarget.checked)
                                    }
                                    aria-label={`${roleLabel(role.name)} · ${feature.name}`}
                                  />
                                </Box>
                              </Table.Td>
                            )
                          })}
                        </Table.Tr>
                      ))}
                  </Fragment>
                ))}
              </Table.Tbody>
            </Table>
          </div>
        )}
      </Card>

      <Modal
        opened={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Quitar permisos"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            Va a quitar permisos de {losingRoles.map((role) => roleLabel(role.name)).join(', ')}.
            Esos usuarios los perderán en el próximo inicio de sesión.
          </Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={() => setConfirmOpen(false)}>
              Cancelar
            </Button>
            <Button
              color="orange"
              loading={saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              Guardar
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  )
}
