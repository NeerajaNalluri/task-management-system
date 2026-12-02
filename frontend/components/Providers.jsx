"use client";
// Wraps every page: the app-wide toast, and "go to login when the session ends".
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { setUnauthorizedHandler } from "../lib/auth";
import { useToast } from "../lib/toast";
import { resetWorkspace } from "../lib/workspace";

function Toast() {
  const { message, visible } = useToast();
  return (
    <div className={`toast${visible ? " show" : ""}`} role="status">
      {message}
    </div>
  );
}

export default function Providers({ children }) {
  const router = useRouter();

  useEffect(() => {
    setUnauthorizedHandler(() => {
      resetWorkspace();
      router.replace("/login");
    });
  }, [router]);

  return (
    <>
      {children}
      <Toast />
    </>
  );
}
