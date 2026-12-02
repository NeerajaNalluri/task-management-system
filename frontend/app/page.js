"use client";
// "/" just forwards: to your home page if signed in, otherwise to the login page.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, isSignedIn } from "../lib/auth";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(isSignedIn() ? `/${getCurrentUser().role}` : "/login");
  }, [router]);
  return null;
}
