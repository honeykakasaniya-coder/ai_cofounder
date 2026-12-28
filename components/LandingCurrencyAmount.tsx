import { formatLandingCurrency, type Currency } from "@/lib/currency";

type AmountKind = "netProfit" | "alertSavings" | "yesterdayRevenue" | "adSpend";

const amounts: Record<AmountKind, number> = {
  netProfit: 18450,
  alertSavings: 420,
  yesterdayRevenue: 31800,
  adSpend: 4720,
};

export default function LandingCurrencyAmount({
  kind,
  currency,
}: {
  kind: AmountKind;
  currency: Currency;
}) {
  return formatLandingCurrency(amounts[kind], currency);
}
