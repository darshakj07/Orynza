'use client';

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="min-h-screen oz-page flex flex-col items-center justify-center px-6 text-center">
      <p className="text-xs uppercase tracking-[0.28em] text-[#C6A15B] font-semibold">Orynza Vault</p>
      <h1 className="font-serif text-3xl sm:text-4xl oz-text mt-3">Something Went Unexpectedly Wrong</h1>
      <p className="text-xs oz-muted max-w-md mt-3">{error.message}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 px-7 py-3 bg-[#111111] dark:bg-[#C6A15B] text-[#D4AF76] dark:text-[#111111] text-xs uppercase tracking-[0.2em] font-semibold"
      >
        Try Again
      </button>
    </div>
  );
}
