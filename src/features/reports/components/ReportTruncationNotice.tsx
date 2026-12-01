import { Alert } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import {
  buildTruncationAlertMessage,
  type ReportTruncation,
} from '../lib/reportTruncation'

type ReportTruncationNoticeProps = {
  truncation: ReportTruncation
}

export function ReportTruncationNotice({ truncation }: ReportTruncationNoticeProps) {
  if (!truncation.isTruncated) return null

  return (
    <Alert
      color="orange"
      variant="light"
      icon={<IconAlertTriangle size={18} />}
      title="Resultado parcial"
    >
      {buildTruncationAlertMessage(truncation)}
    </Alert>
  )
}
