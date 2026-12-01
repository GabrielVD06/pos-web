export type ReportTruncation = {
  totalCount: number
  returnedCount: number
  isTruncated: boolean
}

export function buildReportTruncation(
  totalCount: number | undefined,
  returnedCount: number,
  isTruncated?: boolean,
): ReportTruncation {
  const total = totalCount ?? returnedCount
  return {
    totalCount: total,
    returnedCount,
    isTruncated: isTruncated ?? total > returnedCount,
  }
}

export function formatReportRecordCount(truncation: ReportTruncation): string {
  if (truncation.isTruncated) {
    return `${truncation.returnedCount.toLocaleString('es-CO')} de ${truncation.totalCount.toLocaleString('es-CO')} registros`
  }
  return `${truncation.returnedCount.toLocaleString('es-CO')} registros`
}

export function buildTruncationAlertMessage(truncation: ReportTruncation): string {
  return `Mostrando ${truncation.returnedCount.toLocaleString('es-CO')} de ${truncation.totalCount.toLocaleString('es-CO')} registros. La tabla, los gráficos y las exportaciones incluyen solo los registros visibles. Acotá el período o los filtros para ver el detalle completo.`
}

export function buildTruncationExportLine(truncation: ReportTruncation): string | null {
  if (!truncation.isTruncated) return null
  return buildTruncationAlertMessage(truncation)
}
