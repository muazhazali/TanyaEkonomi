"use client";

import { useSyncExternalStore } from "react";

import { MoonIcon, SunIcon } from "./icons";
import type { Lang } from "@/lib/types";

const THEME_KEY = "tanyaekonomi-theme";
const LANG_KEY = "tanyaekonomi-lang";
const LANG_EVENT = "tanyaekonomi:lang";
const THEME_EVENT = "tanyaekonomi:theme";

function subscribeLang(callback: () => void) {
  window.addEventListener(LANG_EVENT, callback);
  return () => window.removeEventListener(LANG_EVENT, callback);
}

function getLangSnapshot(): Lang {
  return document.documentElement.dataset.lang === "ms" ? "ms" : "en";
}

function getServerLang(): Lang {
  return "en";
}

function applyLanguage(next: Lang) {
  document.documentElement.dataset.lang = next;
  document.documentElement.lang = next;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    // The preference is still applied for this page view.
  }
  window.dispatchEvent(new CustomEvent(LANG_EVENT, { detail: next }));
}

function subscribeTheme(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  return () => window.removeEventListener(THEME_EVENT, callback);
}

function getThemeSnapshot(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function getServerTheme(): "light" | "dark" {
  return "light";
}

function applyTheme(next: "light" | "dark") {
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // The theme is still applied for this page view.
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }));
}

export function BootScript() {
  const script = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");var d=window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.dataset.theme=t==="dark"||t==="light"?t:(d?"dark":"light");var l=localStorage.getItem("${LANG_KEY}");if(l!=="ms"&&l!=="en"){l=(navigator.language||"").toLowerCase().indexOf("ms")===0?"ms":"en";}document.documentElement.dataset.lang=l;document.documentElement.lang=l;}catch(e){document.documentElement.dataset.theme="light";document.documentElement.dataset.lang="en";document.documentElement.lang="en";}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribeLang, getLangSnapshot, getServerLang);
}

export function LanguageToggle() {
  const lang = useLang();
  return (
    <div
      className="inline-flex items-center rounded-md border border-border bg-surface p-0.5"
      role="group"
      aria-label="Language / Bahasa"
    >
      {(["ms", "en"] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => applyLanguage(value)}
          aria-pressed={lang === value}
          className={`rounded px-2 py-1 text-xs font-semibold transition-colors ${
            lang === value
              ? "bg-accent text-accent-contrast"
              : "text-muted hover:text-foreground"
          }`}
        >
          {value === "ms" ? "BM" : "EN"}
        </button>
      ))}
    </div>
  );
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerTheme);
  const lang = useLang();
  const label =
    theme === "dark"
      ? lang === "ms"
        ? "Tukar kepada tema cerah"
        : "Switch to light theme"
      : lang === "ms"
        ? "Tukar kepada tema gelap"
        : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={() => applyTheme(theme === "dark" ? "light" : "dark")}
      aria-label={label}
      title={label}
      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:text-foreground"
    >
      {theme === "dark" ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
