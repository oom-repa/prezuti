"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="btn ml-auto print:hidden">
      Tisknout
    </button>
  );
}
