import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";

export function PasswordInput({
  id, error, ...props
}: ComponentProps<typeof Input> & { id: string; error?: string | null }) {
  return (
    <>
      <Input
        {...props}
        id={id}
        type="password"
        aria-invalid={Boolean(error)}
        aria-describedby={error ? id + "-error" : undefined}
      />
      {error && (
        <p id={id + "-error"} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
