"use client";

import { useFormStatus } from "react-dom";

// Disables itself while its form's action runs (no double submits from the UI side).
export default function SubmitButton({ children, pendingText, className = "", ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} disabled={pending || rest.disabled} className={`${className} disabled:cursor-not-allowed disabled:opacity-60`}>
      {pending ? pendingText ?? children : children}
    </button>
  );
}
