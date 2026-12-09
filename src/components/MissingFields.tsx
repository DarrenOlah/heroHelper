// Shown in a tool's "Your HTML code" panel while the code can't be generated yet.
// Before the user has entered anything it's a quiet gray hint (`idle`); once they've
// partly filled in the form it becomes a red list of exactly what's still missing,
// so it's clear why no code appeared.
//
// Copied from componentHelper (src/components/MissingFields.tsx) — keep the two copies in sync.

interface MissingFieldsProps {
  // Whether the user has entered anything yet.
  started: boolean
  // What still has to be filled in, as short instructions ("Add alt text to slide 2").
  missing: string[]
  // The neutral hint shown before the user has started.
  idle: string
}

export function MissingFields({ started, missing, idle }: MissingFieldsProps) {
  if (!started || missing.length === 0) return <p className="text-xs text-gray-400">{idle}</p>
  return (
    <div role="status" className="text-xs text-red-600">
      <p className="font-medium">To generate the code:</p>
      <ul className="mt-1 space-y-0.5 list-disc list-inside">
        {missing.map(m => (
          <li key={m}>{m}</li>
        ))}
      </ul>
    </div>
  )
}
