export type Option = { upfront: number; retained: number; running: number };
export const horizons = [12, 24, 36] as const;
export function compare(cloud: number, local: Option, hybrid: Option) {
  function scenario({ upfront, running, retained }: Option) {
    if (
      ![upfront, running, retained].every(
        (v) => Number.isSafeInteger(v) && v >= 0,
      )
    )
      throw new RangeError("Invalid cents");
    const monthly = running + retained,
      saving = cloud - monthly;
    return {
      upfront,
      monthly,
      saving,
      paybackMonths: saving > 0 ? upfront / saving : null,
      totals: Object.fromEntries(
        horizons.map((month) => [month, upfront + monthly * month]),
      ) as Record<number, number>,
    };
  }
  return {
    cloud: scenario({ upfront: 0, running: 0, retained: cloud }),
    local: scenario(local),
    hybrid: scenario(hybrid),
  };
}
