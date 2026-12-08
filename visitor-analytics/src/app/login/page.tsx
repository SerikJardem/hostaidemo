"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/workspace/site-top-nav";
import { BASE_PATH } from "@/lib/config";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [info, setInfo] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [forgot, setForgot] = React.useState(false);

  async function onForgot(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch(`${BASE_PATH}/api/auth/forgot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (body?.error === "mail_unconfigured" || body?.error === "mail_failed") {
          setError("Не удалось отправить письмо. Напишите HostAI.");
        } else if (body?.error === "login only in live mode") {
          setError("Замена пароля доступна на боевом входе.");
        } else {
          setError("Не удалось заменить пароль");
        }
        return;
      }
      setInfo(body?.message || "Если этот email есть в HostAI, новый пароль уже отправлен.");
    } catch {
      setError("Сеть недоступна");
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch(`${BASE_PATH}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error === "invalid credentials" ? "Неверный логин или пароль" : "Ошибка входа");
        return;
      }
      // The router adds the base path itself: "/" is the dashboard.
      router.replace("/");
      router.refresh();
    } catch {
      setError("Сеть недоступна");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0a332c] px-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 20% 20%, #1a6b5c 0%, transparent 55%), radial-gradient(ellipse 60% 40% at 90% 80%, #0d4a3f 0%, transparent 50%)",
        }}
      />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-white/95 p-8 shadow-2xl backdrop-blur">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <BrandMark size={48} />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0a332c]">HostAI</h1>
            <p className="mt-1 text-sm text-stone-500">Вход в аналитику заведения</p>
          </div>
        </div>
        <form onSubmit={forgot ? onForgot : onSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Email</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none ring-[#0a332c]/30 focus:ring-2"
            />
          </label>
          {forgot ? (
            <p className="text-sm leading-snug text-stone-500">
              Новый пароль придёт на этот email и заменит текущий.
            </p>
          ) : (
            <label className="block space-y-1.5">
              <span className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-stone-500">
                Пароль
                <button
                  type="button"
                  className="font-medium normal-case tracking-normal text-[#0a332c] underline-offset-2 hover:underline"
                  onClick={() => {
                    setForgot(true);
                    setError(null);
                    setInfo(null);
                  }}
                >
                  Забыли пароль?
                </button>
              </span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm outline-none ring-[#0a332c]/30 focus:ring-2"
              />
            </label>
          )}
          {error ? (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
              {error}
            </p>
          ) : null}
          {info ? (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">
              {info}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#0a332c] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#0d4339] disabled:opacity-60"
          >
            {loading ? "Секунду…" : forgot ? "Отправить новый пароль" : "Войти"}
          </button>
          {forgot ? (
            <button
              type="button"
              className="w-full text-center text-sm text-stone-500 underline-offset-2 hover:underline"
              onClick={() => {
                setForgot(false);
                setError(null);
                setInfo(null);
              }}
            >
              Вернуться ко входу
            </button>
          ) : null}
        </form>
        <p className="mt-6 text-center text-xs text-stone-400">
          Доступ выдаёт HostAI. Самостоятельная регистрация закрыта.
        </p>
      </div>
    </div>
  );
}
