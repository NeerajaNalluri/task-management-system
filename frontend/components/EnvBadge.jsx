"use client";
// The coloured environment label in the corner (DEV / PROD / SANDBOX / UAT).
// One build for every environment (single URL): it shows the environment you signed in to.
// A build made for one environment (NEXT_PUBLIC_APP_ENV) always shows that one.
import { useEffect } from "react";
import { useEnvironment } from "../lib/auth";
import { APP_ENV } from "../lib/config";

export default function EnvBadge() {
  const signedIn = useEnvironment();
  const env = APP_ENV || signedIn;

  useEffect(() => {
    document.title = !env || env === "prod" ? "Task Manager" : `Task Manager (${env.toUpperCase()})`;
  }, [env]);

  if (!env) return null;
  return (
    <div className={`env-badge env-${env}`} title={`Environment: ${env}`}>
      {env.toUpperCase()}
    </div>
  );
}
