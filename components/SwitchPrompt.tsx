import { switchUser } from "@/app/actions.ts";
import SubmitButton from "./SubmitButton.tsx";

// Shown when the current demo account can't see a page; one click switches role.
export default function SwitchPrompt({ title, uid, label, next }: { title: string; uid: string; label: string; next: string }) {
  return (
    <div className="mx-auto max-w-md px-5 py-24 text-center">
      <p className="text-xl font-semibold">{title}</p>
      <form action={switchUser} className="mt-6">
        <input type="hidden" name="uid" value={uid} />
        <input type="hidden" name="next" value={next} />
        <SubmitButton className="rounded-xl bg-ink px-6 py-3 font-semibold text-white">{label}</SubmitButton>
      </form>
    </div>
  );
}
