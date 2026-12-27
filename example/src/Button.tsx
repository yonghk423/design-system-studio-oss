import './theme.css'
export function Button({label}:{label:string}) {
  return <button style={{backgroundColor:'var(--color-action)',color:'var(--color-surface)'}}>{label}</button>
}
