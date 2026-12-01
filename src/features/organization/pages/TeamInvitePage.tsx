import {
  ActionIcon,
  Button,
  Group,
  Modal,
  Paper,
  PasswordInput,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { IconPencil, IconUserCheck, IconUserOff } from '@tabler/icons-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { api } from '../../../api/client'
import { getApiErrorMessage } from '../../../api/errors'
import type { InvitedTenantUser, TenantUserMember } from '../../../api/types'
import { FormDrawer } from '../../../components/crud/FormDrawer'
import { ListToolbar } from '../../../components/crud/ListToolbar'
import { PageHeader } from '../../../components/shared/PageHeader'
import { TEAM_ROLES } from '../../../lib/enums'
import { ROLE_LABELS } from '../../../lib/permissions'
import { useAuthStore } from '../../../stores/authStore'

type PendingRoleChange = {
  member: TenantUserMember
  role: string
}

type EditFormValues = {
  email: string
  displayName: string
  password: string
  confirmPassword: string
}

function roleSelectData(currentRole: string) {
  const isGeneralAdmin = currentRole === 'Administrator' || currentRole === 'Owner'
  const currentOption = isGeneralAdmin
    ? [{ value: currentRole, label: ROLE_LABELS[currentRole] ?? currentRole, disabled: true }]
    : []
  return [...currentOption, ...TEAM_ROLES]
}

export function TeamInvitePage() {
  const queryClient = useQueryClient()
  const currentEmail = useAuthStore((s) => s.email)
  const [pending, setPending] = useState<PendingRoleChange | null>(null)
  const [accessTarget, setAccessTarget] = useState<TenantUserMember | null>(null)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<TenantUserMember | null>(null)
  const [pendingProfile, setPendingProfile] = useState<EditFormValues | null>(null)
  const [includeInactive, setIncludeInactive] = useState(false)

  const form = useForm({
    initialValues: {
      email: '',
      password: '',
      displayName: '',
      role: 'Waitress',
    },
    validate: {
      email: (v) => (/^\S+@\S+$/.test(v) ? null : 'Correo no válido'),
      role: (v) => (v ? null : 'Obligatorio'),
    },
  })

  const editForm = useForm<EditFormValues>({
    initialValues: {
      email: '',
      displayName: '',
      password: '',
      confirmPassword: '',
    },
    validate: {
      email: (v) => (/^\S+@\S+$/.test(v) ? null : 'Correo no válido'),
      password: (v, values) => {
        if (!v) return null
        if (v.length < 8) return 'Mínimo 8 caracteres'
        if (v !== values.confirmPassword) return 'Las contraseñas no coinciden'
        return null
      },
      confirmPassword: (v, values) => {
        if (!values.password) return null
        if (v !== values.password) return 'Las contraseñas no coinciden'
        return null
      },
    },
  })

  const openInvite = () => {
    form.reset()
    setInviteOpen(true)
  }

  const openEdit = (member: TenantUserMember) => {
    setPendingProfile(null)
    setEditTarget(member)
    editForm.setValues({
      email: member.email,
      displayName: member.displayName ?? '',
      password: '',
      confirmPassword: '',
    })
    editForm.clearErrors()
  }

  const submitEdit = (values: EditFormValues) => {
    if (!editTarget) return
    const emailChanged = values.email.trim().toLowerCase() !== editTarget.email.trim().toLowerCase()
    const passwordChanged = values.password.trim().length > 0
    if (emailChanged || passwordChanged) {
      setPendingProfile(values)
      return
    }
    updateProfileMutation.mutate({ tenantUserId: editTarget.tenantUserId, values })
  }

  const membersQuery = useQuery({
    queryKey: ['tenantUsers', includeInactive],
    queryFn: async () => {
      const { data } = await api.get<TenantUserMember[]>('/api/TenantUsers', {
        params: { includeInactive },
      })
      return data
    },
  })

  const inviteMutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<InvitedTenantUser>('/api/TenantUsers/invite', {
        email: form.values.email.trim(),
        password: form.values.password || undefined,
        displayName: form.values.displayName.trim() || undefined,
        role: form.values.role,
      })
      return data
    },
    onSuccess: (data) => {
      notifications.show({
        title: 'Usuario invitado',
        message: `ID de usuario del tenant: ${data.tenantUserId}`,
        color: 'teal',
      })
      form.reset()
      setInviteOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['tenantUsers'] })
    },
    onError: (err) =>
      notifications.show({ title: 'Invitación fallida', message: getApiErrorMessage(err), color: 'red' }),
  })

  const changeRoleMutation = useMutation({
    mutationFn: async ({ tenantUserId, role }: { tenantUserId: string; role: string }) => {
      const { data } = await api.put<TenantUserMember>(`/api/TenantUsers/${tenantUserId}/role`, { role })
      return data
    },
    onSuccess: (data) => {
      notifications.show({
        title: 'Rol actualizado',
        message: `${data.email} ahora es ${ROLE_LABELS[data.role] ?? data.role}. Debe cerrar sesión y volver a entrar.`,
        color: 'teal',
      })
      setPending(null)
      void queryClient.invalidateQueries({ queryKey: ['tenantUsers'] })
    },
    onError: (err) =>
      notifications.show({ title: 'No se pudo cambiar el rol', message: getApiErrorMessage(err), color: 'red' }),
  })

  const updateProfileMutation = useMutation({
    mutationFn: async ({
      tenantUserId,
      values,
    }: {
      tenantUserId: string
      values: EditFormValues
    }) => {
      const { data } = await api.put<TenantUserMember>(`/api/TenantUsers/${tenantUserId}/profile`, {
        email: values.email.trim(),
        displayName: values.displayName.trim() || null,
        password: values.password.trim() || undefined,
      })
      return data
    },
    onSuccess: (data, variables) => {
      const emailChanged =
        !!editTarget && data.email.trim().toLowerCase() !== editTarget.email.trim().toLowerCase()
      const passwordChanged = variables.values.password.trim().length > 0
      notifications.show({
        title: 'Integrante actualizado',
        message:
          emailChanged || passwordChanged
            ? `${data.displayName?.trim() || data.email} debe entrar con el correo y la contraseña vigentes. Una sesión abierta puede durar hasta una hora.`
            : `${data.displayName?.trim() || data.email} quedó actualizado.`,
        color: 'teal',
      })
      setPendingProfile(null)
      setEditTarget(null)
      editForm.reset()
      void queryClient.invalidateQueries({ queryKey: ['tenantUsers'] })
    },
    onError: (err) =>
      notifications.show({
        title: 'No se pudo actualizar',
        message: getApiErrorMessage(err),
        color: 'red',
      }),
  })

  const setActiveMutation = useMutation({
    mutationFn: async ({ tenantUserId, isActive }: { tenantUserId: string; isActive: boolean }) => {
      const { data } = await api.put<TenantUserMember>(`/api/TenantUsers/${tenantUserId}/active`, { isActive })
      return data
    },
    onSuccess: (data) => {
      notifications.show({
        title: data.isActive ? 'Acceso reactivado' : 'Acceso desactivado',
        message: data.isActive
          ? `${data.email} ya puede entrar a este local.`
          : `${data.email} ya no podrá entrar a este local. Si tiene sesión abierta, puede durar hasta una hora.`,
        color: data.isActive ? 'teal' : 'gray',
      })
      setAccessTarget(null)
      void queryClient.invalidateQueries({ queryKey: ['tenantUsers'] })
    },
    onError: (err) =>
      notifications.show({ title: 'No se pudo actualizar el acceso', message: getApiErrorMessage(err), color: 'red' }),
  })

  const members = membersQuery.data ?? []
  const pendingLabel = pending ? (ROLE_LABELS[pending.role] ?? pending.role) : ''
  const pendingCurrent = pending ? (ROLE_LABELS[pending.member.role] ?? pending.member.role) : ''

  const rows = useMemo(
    () =>
      members.map((member) => {
        const isSelf = member.email.trim().toLowerCase() === currentEmail.trim().toLowerCase()
        return (
          <Table.Tr key={member.tenantUserId} opacity={member.isActive ? 1 : 0.65}>
            <Table.Td>
              <Text size="sm" fw={500}>
                {member.displayName?.trim() || '—'}
              </Text>
              {!member.isActive ? (
                <Text size="xs" c="dimmed">
                  Sin acceso
                </Text>
              ) : null}
            </Table.Td>
            <Table.Td>
              <Text size="sm">{member.email}</Text>
            </Table.Td>
            <Table.Td>
              <Select
                size="sm"
                aria-label={`Rol de ${member.email}`}
                data={roleSelectData(member.role)}
                value={member.role}
                disabled={isSelf || !member.isActive || changeRoleMutation.isPending}
                allowDeselect={false}
                onChange={(value) => {
                  if (!value || value === member.role) return
                  setPending({ member, role: value })
                }}
              />
              {isSelf ? (
                <Text size="xs" c="dimmed">
                  No puede cambiar su propio rol
                </Text>
              ) : null}
            </Table.Td>
            <Table.Td>
              <Group gap={6} justify="flex-end" wrap="nowrap">
                <ActionIcon
                  variant="light"
                  size="md"
                  aria-label={`Editar ${member.email}`}
                  onClick={() => openEdit(member)}
                >
                  <IconPencil size={16} />
                </ActionIcon>
                {isSelf ? null : (
                  <ActionIcon
                    variant="light"
                    color={member.isActive ? 'red' : 'teal'}
                    size="md"
                    aria-label={member.isActive ? `Desactivar ${member.email}` : `Reactivar ${member.email}`}
                    onClick={() => setAccessTarget(member)}
                  >
                    {member.isActive ? <IconUserOff size={16} /> : <IconUserCheck size={16} />}
                  </ActionIcon>
                )}
              </Group>
            </Table.Td>
          </Table.Tr>
        )
      }),
    [changeRoleMutation.isPending, currentEmail, members],
  )

  return (
    <Stack gap="md">
      <PageHeader
        title="Equipo"
        description="Acceso a este local. Desactivar no borra el historial. El usuario no podrá entrar de nuevo; una sesión abierta puede durar hasta una hora."
      />
      <ListToolbar
        onAdd={openInvite}
        addLabel="+ Invitar"
        includeInactive={includeInactive}
        onIncludeInactiveChange={setIncludeInactive}
      />

      <Paper withBorder p="md" radius="md">
        {membersQuery.isError ? (
          <Text size="sm" c="red">
            No se pudo cargar el equipo. {getApiErrorMessage(membersQuery.error)}
          </Text>
        ) : (
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Nombre</Table.Th>
                <Table.Th>Correo</Table.Th>
                <Table.Th>Rol</Table.Th>
                <Table.Th w={92} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {membersQuery.isLoading ? (
                <Table.Tr>
                  <Table.Td colSpan={4}>
                    <Text size="sm" c="dimmed">
                      Cargando…
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ) : members.length === 0 ? (
                <Table.Tr>
                  <Table.Td colSpan={4}>
                    <Text size="sm" c="dimmed">
                      {includeInactive ? 'No hay miembros.' : 'Aún no hay miembros activos.'}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ) : (
                rows
              )}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      <FormDrawer
        opened={editTarget !== null}
        onClose={() => {
          if (updateProfileMutation.isPending) return
          setPendingProfile(null)
          setEditTarget(null)
        }}
        title={editTarget ? `Editar a ${editTarget.displayName?.trim() || editTarget.email}` : 'Editar integrante'}
      >
        {editTarget ? (
          <form onSubmit={editForm.onSubmit(submitEdit)}>
            <Stack gap="sm">
              <TextInput label="Nombre para mostrar" {...editForm.getInputProps('displayName')} />
              <TextInput
                label="Correo"
                type="email"
                required
                description="Es el usuario para entrar. Si está en otros locales, cambia en todos."
                disabled={editTarget.email.trim().toLowerCase() === currentEmail.trim().toLowerCase()}
                {...editForm.getInputProps('email')}
              />
              <PasswordInput
                label="Nueva contraseña"
                description="Déjela vacía para no cambiarla"
                placeholder="Dejar igual"
                disabled={editTarget.email.trim().toLowerCase() === currentEmail.trim().toLowerCase()}
                {...editForm.getInputProps('password')}
              />
              <PasswordInput
                label="Repetir contraseña"
                disabled={
                  editTarget.email.trim().toLowerCase() === currentEmail.trim().toLowerCase() ||
                  !editForm.values.password
                }
                {...editForm.getInputProps('confirmPassword')}
              />
              {editTarget.email.trim().toLowerCase() === currentEmail.trim().toLowerCase() ? (
                <Text size="xs" c="dimmed">
                  No puede cambiar su propio correo ni contraseña. Pida a otro administrador si necesita hacerlo.
                </Text>
              ) : (
                <Text size="xs" c="dimmed">
                  El rol se cambia en la tabla. Desactivar acceso sigue en el icono rojo.
                </Text>
              )}
              <Button type="submit" fullWidth loading={updateProfileMutation.isPending} mt="sm">
                Guardar
              </Button>
            </Stack>
          </form>
        ) : null}
      </FormDrawer>

      <FormDrawer opened={inviteOpen} onClose={() => setInviteOpen(false)} title="Invitar al equipo">
        <form onSubmit={form.onSubmit(() => inviteMutation.mutate())}>
          <Stack gap="sm">
            <TextInput label="Correo" type="email" required {...form.getInputProps('email')} />
            <PasswordInput
              label="Contraseña"
              description="Obligatoria para correos nuevos; déjela vacía si el usuario ya existe globalmente"
              {...form.getInputProps('password')}
            />
            <TextInput label="Nombre para mostrar" {...form.getInputProps('displayName')} />
            <Select label="Rol" data={[...TEAM_ROLES]} required {...form.getInputProps('role')} />
            <Text size="xs" c="dimmed">
              No se asigna Administrator Gral. desde aquí. Si el correo ya existió en este local y fue desactivado, se
              reactiva.
            </Text>
            <Button type="submit" fullWidth loading={inviteMutation.isPending} mt="sm">
              Enviar invitación
            </Button>
          </Stack>
        </form>
      </FormDrawer>

      <Modal opened={pending !== null} onClose={() => setPending(null)} title="Cambiar rol" centered>
        <Stack gap="md">
          <Text size="sm">
            ¿Cambiar a {pending?.member.displayName || pending?.member.email} de {pendingCurrent} a {pendingLabel}? Debe
            volver a iniciar sesión para usar el nuevo rol.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button
              loading={changeRoleMutation.isPending}
              onClick={() => {
                if (!pending) return
                changeRoleMutation.mutate({
                  tenantUserId: pending.member.tenantUserId,
                  role: pending.role,
                })
              }}
            >
              Cambiar rol
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={pendingProfile !== null}
        onClose={() => setPendingProfile(null)}
        title="Confirmar cambios de acceso"
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            {pendingProfile &&
            editTarget &&
            pendingProfile.email.trim().toLowerCase() !== editTarget.email.trim().toLowerCase()
              ? `Va a entrar con ${pendingProfile.email.trim()}. Si está en otros locales, el correo cambia en todos. Una sesión abierta puede durar hasta una hora.`
              : 'Debe usar la nueva contraseña para entrar. Una sesión abierta puede durar hasta una hora.'}
          </Text>
          {pendingProfile?.password ? (
            <Text size="sm" c="dimmed">
              Si también cambió la contraseña, dígale la nueva de forma segura. Nadie podrá ver la anterior.
            </Text>
          ) : null}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setPendingProfile(null)}>
              Cancelar
            </Button>
            <Button
              loading={updateProfileMutation.isPending}
              onClick={() => {
                if (!editTarget || !pendingProfile) return
                updateProfileMutation.mutate({
                  tenantUserId: editTarget.tenantUserId,
                  values: pendingProfile,
                })
              }}
            >
              Guardar cambios
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={accessTarget !== null}
        onClose={() => setAccessTarget(null)}
        title={accessTarget?.isActive ? 'Desactivar acceso' : 'Reactivar acceso'}
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            {accessTarget?.isActive
              ? `¿Quitar el acceso de ${accessTarget.displayName || accessTarget.email} a este local? Ya no podrá entrar. El historial se conserva. Si tiene un turno de caja abierto, ciérrelo primero.`
              : `¿Reactivar el acceso de ${accessTarget?.displayName || accessTarget?.email} a este local? Usará la misma contraseña.`}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setAccessTarget(null)}>
              Cancelar
            </Button>
            <Button
              color={accessTarget?.isActive ? 'red' : 'teal'}
              loading={setActiveMutation.isPending}
              onClick={() => {
                if (!accessTarget) return
                setActiveMutation.mutate({
                  tenantUserId: accessTarget.tenantUserId,
                  isActive: !accessTarget.isActive,
                })
              }}
            >
              {accessTarget?.isActive ? 'Desactivar acceso' : 'Reactivar'}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  )
}
