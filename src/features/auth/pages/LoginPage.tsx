import { Alert, Button, Paper, PasswordInput, Select, Stack, TextInput, Title } from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../../api/client'
import type { AuthResponse, LoginTenantOption } from '../../../api/types'
import { AppLogo } from '../../../components/shared/AppLogo'
import { AppUpdateFooter } from '../../../components/shared/AppUpdateControls'
import { ColorSchemeToggle } from '../../../components/shared/ColorSchemeToggle'
import { queryClient } from '../../../api/queryClient'
import { applyAuthSession } from '../applyAuthSession'
import { getLoginErrorMessage, parseMultipleTenantsLoginError } from '../loginErrors'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const sessionExpiredNotified = useRef(false)
  const [tenantChoices, setTenantChoices] = useState<LoginTenantOption[] | null>(null)
  const tenantChoicesRef = useRef<LoginTenantOption[] | null>(null)
  tenantChoicesRef.current = tenantChoices

  useEffect(() => {
    const session = searchParams.get('session')
    if (
      (session !== 'expired' && session !== 'tenant_required') ||
      sessionExpiredNotified.current
    ) {
      return
    }
    sessionExpiredNotified.current = true
    notifications.show({
      title: session === 'tenant_required' ? 'Sesión inválida' : 'Sesión expirada',
      message:
        session === 'tenant_required'
          ? 'No se pudo determinar el local. Vuelva a iniciar sesión.'
          : 'Vuelva a iniciar sesión para continuar.',
      color: 'orange',
    })
  }, [searchParams])

  const form = useForm({
    initialValues: {
      email: '',
      password: '',
      tenantSlug: '',
    },
    validate: {
      email: (v) => (/^\S+@\S+$/.test(v) ? null : 'Correo no válido'),
      password: (v) => (v.length < 6 ? 'Mínimo 6 caracteres' : null),
      tenantSlug: (v) => (tenantChoicesRef.current && !v ? 'Seleccione el local' : null),
    },
  })

  const completeLogin = (data: AuthResponse) => {
    // Drop previous tenant's cached queries before entering the app.
    queryClient.clear()
    applyAuthSession(data)
    notifications.show({ title: 'Bienvenido', message: data.tenantSlug, color: 'teal' })
    const returnUrl = searchParams.get('returnUrl')
    const destination =
      returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/dashboard'
    navigate(destination)
  }

  const submit = form.onSubmit(async (values) => {
    try {
      const { data } = await api.post<AuthResponse>('/api/Auth/login', {
        email: values.email,
        password: values.password,
        tenantSlug: values.tenantSlug || undefined,
      })
      completeLogin(data)
    } catch (err: unknown) {
      const multiTenant = parseMultipleTenantsLoginError(err)
      if (multiTenant) {
        setTenantChoices(multiTenant.tenants)
        if (!values.tenantSlug && multiTenant.tenants.length === 1) {
          form.setFieldValue('tenantSlug', multiTenant.tenants[0].slug)
        }
        form.setFieldError('tenantSlug', 'Seleccione el local')
        return
      }

      setTenantChoices(null)
      notifications.show({
        title: 'Error al iniciar sesión',
        message: getLoginErrorMessage(err),
        color: 'red',
      })
    }
  })

  const tenantSelectData = (tenantChoices ?? []).map((t) => ({
    value: t.slug,
    label: t.name,
  }))

  return (
    <Stack align="center" justify="center" mih="100vh" className="auth-page" p="md" pos="relative">
      <div style={{ position: 'absolute', top: 16, right: 16 }}>
        <ColorSchemeToggle />
      </div>

      <Stack align="center" gap="lg" w="100%" maw={440}>
        <AppLogo variant="auth" to={null} />

        <Paper radius="md" p="xl" withBorder w="100%" shadow="md">
          <Title order={2} mb="lg" ta="center">
            Iniciar sesión
          </Title>
          <form onSubmit={submit}>
            <Stack gap="sm">
              {tenantChoices && (
                <Alert color="blue" title="Varios locales" variant="light">
                  Su cuenta está en varios locales. Elija con cuál desea ingresar.
                </Alert>
              )}
              <TextInput
                label="Correo"
                placeholder="usted@empresa.com"
                {...form.getInputProps('email')}
                disabled={Boolean(tenantChoices)}
              />
              <PasswordInput
                label="Contraseña"
                {...form.getInputProps('password')}
                disabled={Boolean(tenantChoices)}
              />
              {tenantChoices ? (
                <Select
                  label="Local"
                  placeholder="Seleccione un local"
                  data={tenantSelectData}
                  searchable
                  nothingFoundMessage="Sin coincidencias"
                  {...form.getInputProps('tenantSlug')}
                />
              ) : (
                <TextInput
                  label="Identificador del local"
                  description="Opcional si solo pertenece a un local"
                  placeholder="mi-negocio"
                  {...form.getInputProps('tenantSlug')}
                />
              )}
              {tenantChoices && (
                <Button
                  variant="subtle"
                  size="compact-sm"
                  onClick={() => {
                    setTenantChoices(null)
                    form.setFieldValue('tenantSlug', '')
                    form.clearFieldError('tenantSlug')
                  }}
                >
                  Usar otra cuenta
                </Button>
              )}
              <Button type="submit" fullWidth mt="sm">
                {tenantChoices ? 'Ingresar al local' : 'Continuar'}
              </Button>
            </Stack>
          </form>
        </Paper>
        <AppUpdateFooter />
      </Stack>
    </Stack>
  )
}
