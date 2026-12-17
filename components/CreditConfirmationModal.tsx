"use client";

import { useState } from "react";

interface CreditConfirmationModalProps {
  isOpen: boolean;
  actionName: string;
  cost: number;
  remainingCredits: number;
  onConfirm: (alwaysAllow: boolean) => void;
  onCancel: () => void;
}

export default function CreditConfirmationModal({
  isOpen,
  actionName,
  cost,
  remainingCredits,
  onConfirm,
  onCancel,
}: CreditConfirmationModalProps) {
  const [alwaysAllow, setAlwaysAllow] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="credit-confirmation-title"
        className="w-full max-w-md rounded-2xl border border-zinc-700 bg-[#111113] p-6 text-zinc-200 shadow-2xl"
      >
        <h2
          id="credit-confirmation-title"
          className="text-lg font-semibold text-white"
        >
          Confirm credit use
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-300">
          This action ({actionName}) will cost {cost}{" "}
          {cost === 1 ? "credit" : "credits"}. Are you sure?
        </p>
        <p className="mt-2 text-xs text-zinc-500">
          Available credits: {remainingCredits}
        </p>

        <label className="mt-5 flex cursor-pointer items-center gap-2 text-sm text-zinc-400">
          <input
            type="checkbox"
            checked={alwaysAllow}
            onChange={(event) => setAlwaysAllow(event.target.checked)}
            className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-indigo-500 focus:ring-indigo-500"
          />
          Always allow without asking again
        </label>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-900"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(alwaysAllow)}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Confirm &amp; Spend {cost} {cost === 1 ? "credit" : "credits"}
          </button>
        </div>
      </section>
    </div>
  );
}
