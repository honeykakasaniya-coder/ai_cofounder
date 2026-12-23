"use client";

interface CreditUpgradeModalProps {
  isOpen: boolean;
  isExhausted: boolean;
  actionName?: string;
  remainingCredits?: number;
  onClose: () => void;
  onUpgrade?: () => void;
}

export default function CreditUpgradeModal({
  isOpen,
  isExhausted,
  actionName,
  remainingCredits,
  onClose,
  onUpgrade,
}: CreditUpgradeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="credit-upgrade-title"
        className="w-full max-w-md rounded-2xl border border-zinc-700 bg-[#111113] p-6 text-zinc-200 shadow-2xl"
      >
        <h2 id="credit-upgrade-title" className="text-lg font-semibold text-white">
          {isExhausted
            ? "Out of AI Credits"
            : "More Credits Needed for This Action"}
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          {isExhausted
            ? "Your credit balance is 0. Upgrade your plan or buy +250 Bonus Credits to unlock dashboard actions."
            : `You have ${remainingCredits ?? 0} credit${
                remainingCredits === 1 ? "" : "s"
              } remaining, but ${actionName ?? "this action"} needs more. Upgrade your plan or buy +250 Bonus Credits to continue.`}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-900"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onUpgrade?.();
            }}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Upgrade Plan / Buy +250 Credits
          </button>
        </div>
      </section>
    </div>
  );
}
