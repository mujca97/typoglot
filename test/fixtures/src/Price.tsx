export function Price({ value }: { value: number }) {
  const label = `${value.toFixed(2)} €`;
  return <p title="Total price">{label} — {new Date().toLocaleDateString()}</p>;
}
