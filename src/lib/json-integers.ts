const integerPattern = /^-?\d+$/

export const inexactIntegerMessage =
  "A whole number has too many digits to keep exactly. Write it as text in quotes."

/** Whether an integer literal changes value when read as a JavaScript number. */
export function isInexactInteger(literal: string) {
  return (
    integerPattern.test(literal) &&
    !Number.isSafeInteger(Number(literal)) &&
    (!Number.isFinite(Number(literal)) ||
      BigInt(literal) !== BigInt(Number(literal)))
  )
}

type ParseWithSource = (
  text: string,
  reviver: (
    key: string,
    value: unknown,
    context?: { source?: string }
  ) => unknown
) => unknown

/** JSON.parse that also reports integers the parsed value could not keep. */
export function parseJsonIntegers(text: string) {
  let inexact = false
  const value = (JSON.parse as ParseWithSource)(
    text,
    (_key, entry, context) => {
      if (typeof entry === "number" && !Number.isSafeInteger(entry)) {
        // Browsers without source text access cannot tell, so assume a loss.
        inexact ||= context?.source
          ? isInexactInteger(context.source)
          : Number.isInteger(entry)
      }
      return entry
    }
  )
  return { inexact, value }
}
