"use client";
// Page guard: shows its children only to a signed-in user with the right role.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, isSignedIn, verify } from "../lib/auth";

export default function RequireRole({ role, children }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isSignedIn()) return router.replace("/login");
      const user = getCurrentUser();
      if (user.role !== role) return router.replace(`/${user.role}`);
      const ok = await verify(); // the server checks the token here
      if (cancelled) return;
      if (ok) setAllowed(true);
      else router.replace("/login");
    })();
    return () => {
      cancelled = true;
    };
  }, [role, router]);

  return allowed ? children : null;
}
