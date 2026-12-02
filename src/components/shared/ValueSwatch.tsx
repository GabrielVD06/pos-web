/** Small color dot for attribute values that define a swatch (e.g. Color: Azul). */
export function ValueSwatch({ hex }: { hex: string | null | undefined }) {
  if (!hex) return null
  return (
    <span
      style={{
        display: 'inline-block',
        width: 10,
        height: 10,
        borderRadius: 999,
        background: hex,
        border: '1px solid var(--mantine-color-default-border)',
        marginRight: 4,
        verticalAlign: 'middle',
      }}
    />
  )
}
