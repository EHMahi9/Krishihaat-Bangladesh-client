"use client";

export function LoadError() {
  return (
    <div role="alert" className="my-6 rounded-xl border border-amber-500 p-5 text-center">
      <p>We couldn’t load this information. Check your connection and try again.</p>
      <button type="button" onClick={() => window.location.reload()}
        className="mt-3 rounded-lg bg-emerald-700 px-4 py-2 text-white hover:bg-emerald-800">
        Try again
      </button>
    </div>
  );
}
