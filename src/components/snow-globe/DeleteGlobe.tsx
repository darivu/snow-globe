"use client";

import { useRef, useState } from "react";

const button =
  "min-h-11 rounded px-4 text-sm font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#ffc061] disabled:opacity-50";

/** Deletes a globe its maker is looking at, after asking, and goes back to the shelf. */
export function DeleteGlobe({ shareId, className }: { shareId: string; className: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function deleteGlobe() {
    setDeleting(true);
    setFailure(null);
    try {
      const response = await fetch(`/api/drawings/${shareId}`, { method: "DELETE" });
      if (response.ok) {
        // Replaces this page, whose link no longer works.
        window.location.replace("/");
        return;
      }
      const body = await response.json().catch(() => null);
      setFailure(body?.error ?? "It couldn’t be deleted. Try again.");
    } catch {
      setFailure("Couldn’t reach the server. Check your connection.");
    }
    setDeleting(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFailure(null);
          dialogRef.current!.showModal();
        }}
        className={className}
      >
        Delete
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="delete-globe-title"
        className="pointer-events-auto m-auto w-[calc(100%-1.5rem)] max-w-sm rounded-md border border-[#5b7d9c] bg-[#0c2038] p-5 text-left text-sm text-foreground shadow-[0_12px_30px_#030d1c] text-shadow-none backdrop:bg-[#030d1c]/70"
      >
        <h2 id="delete-globe-title" className="globe-title text-xl leading-tight">
          Delete this snow globe?
        </h2>
        <p className="mt-2 text-[#c0d9ea]">
          The picture and your words will be gone for good, and its link will stop working.
        </p>
        {failure && (
          <p role="alert" className="mt-2 text-[#ffb59e]">
            {failure}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-1">
          <button
            type="button"
            disabled={deleting}
            onClick={() => dialogRef.current!.close()}
            className={`${button} hover:bg-[#1b3c5d]`}
          >
            Keep it
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void deleteGlobe()}
            className={`${button} bg-[#c3291e] text-white hover:bg-[#d63a2e]`}
          >
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </dialog>
    </>
  );
}
