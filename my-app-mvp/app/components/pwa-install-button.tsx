"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function PwaInstallButton() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const initialStateFrame = window.requestAnimationFrame(() => {
      setInstalled(window.matchMedia("(display-mode: standalone)").matches);
    });
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.cancelAnimationFrame(initialStateFrame);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!installPrompt) {
      setHelpOpen(true);
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallPrompt(null);
  }

  if (installed) return null;

  return <>
    <button type="button" onClick={install} aria-label="Install Kito app" title="Install Kito app" className="button-secondary !min-h-10 !w-10 !p-0">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
    {helpOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setHelpOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="install-kito-title" className="surface-card w-full max-w-md p-6 shadow-card">
        <div className="flex items-start justify-between gap-4">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent">Installable app</p><h2 id="install-kito-title" className="mt-2 text-lg font-bold">Add Kito to your device</h2></div>
          <button type="button" aria-label="Close install instructions" onClick={() => setHelpOpen(false)} className="button-secondary !min-h-9 !w-9 !p-0">×</button>
        </div>
        <p className="mt-4 text-sm leading-6 text-secondary">Open your browser menu and choose <strong className="text-primary">Install app</strong> or <strong className="text-primary">Add to Home Screen</strong>. On iPhone or iPad, open this page in Safari, tap Share, then choose Add to Home Screen.</p>
        <button type="button" onClick={() => setHelpOpen(false)} className="button-primary mt-5 w-full">Got it</button>
      </section>
    </div>}
  </>;
}
