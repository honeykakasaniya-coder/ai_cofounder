"use client";

import { useSyncExternalStore } from "react";
import {
  getLandingCurrency,
  subscribeToLandingCurrency,
  type Currency,
} from "@/lib/currency";

type AmountKind = "netProfit" | "alertSavings" | "yesterdayRevenue" | "adSpend";

const amounts: Record<AmountKind, Record<Currency, string>> = {
  netProfit: { INR: "₹1,42,500", USD: "$18,450" },
  alertSavings: { INR: "₹3,500", USD: "$420" },
  yesterdayRevenue: { INR: "₹2,45,800", USD: "$31,800" },
  adSpend: { INR: "₹38,600", USD: "$4,720" },
};

const getServerCurrency = (): Currency => "USD";

export default function LandingCurrencyAmount({
  kind,
}: {
  kind: AmountKind;
}) {
  const currency = useSyncExternalStore(
    subscribeToLandingCurrency,
    getLandingCurrency,
    getServerCurrency,
  );

  return amounts[kind][currency];
}
