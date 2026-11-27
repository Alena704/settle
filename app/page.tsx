"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

type AuthMode = "login" | "signup";
type Provider = "apple" | "google" | "vk";

const socialProviders: { name: Provider; label: string }[] = [
  { name: "apple", label: "Apple" },
  { name: "google", label: "Google" },
  { name: "vk", label: "VK" },
];

function StatusBar() {
  return (
    <div className="status-bar" aria-hidden="true">
      <span className="status-time">9:41</span>
      <span className="status-indicators">
        <span className="cell-bars"><i /><i /><i /><i /></span>
        <Image src="/assets/auth/wifi.svg" alt="" width={20} height={14} />
        <span className="battery"><i /></span>
      </span>
    </div>
  );
}

function BrandLockup({ login }: { login: boolean }) {
  return (
    <div className={`brand-lockup ${login ? "brand-lockup-login" : "brand-lockup-signup"}`}>
      <Image className="brand-mark" src="/assets/auth/logo-mark.svg" alt="" width={36} height={36} priority />
      <span className="brand-wordmark">Settle</span>
      <p>{login ? "Ваш помощник для комфортного заселения" : "Создайте аккаунт, чтобы управлять бронированиями и получать инструкции по заселению"}</p>
    </div>
  );
}

function TextField({
  kind,
  mode,
  visible,
  onToggleVisibility,
}: {
  kind: "name" | "email" | "password";
  mode: AuthMode;
  visible?: boolean;
  onToggleVisibility?: () => void;
}) {
  const field = {
    name: { label: "Имя", icon: "/assets/auth/name.svg", width: 16, height: 16, type: "text", autoComplete: "name" },
    email: { label: "Электронная почта", icon: "/assets/auth/email.svg", width: 16, height: 16, type: "email", autoComplete: "email" },
    password: { label: "Пароль", icon: "/assets/auth/lock.svg", width: 16, height: 16, type: visible ? "text" : "password", autoComplete: mode === "signup" ? "new-password" : "current-password" },
  }[kind];

  return (
    <label className={`auth-field auth-field-${kind}`}>
      <span className="visually-hidden">{field.label}</span>
      <span className="field-icon-frame"><Image className="field-icon" src={field.icon} alt="" width={field.width} height={field.height} /></span>
      <input
        type={field.type}
        name={kind}
        placeholder={field.label}
        autoComplete={field.autoComplete}
        required
        minLength={kind === "password" ? 8 : undefined}
        pattern={kind === "password" ? "(?=.*[A-Za-zА-Яа-яЁё])(?=.*[0-9]).{8,}" : undefined}
        aria-describedby={kind === "password" && mode === "signup" ? "password-hint" : undefined}
      />
      {kind === "password" && onToggleVisibility && (
        <button
          className="visibility-toggle"
          type="button"
          aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
          onClick={onToggleVisibility}
        >
          <Image src="/assets/auth/eye-open.svg" alt="" width={16} height={16} />
        </button>
      )}
    </label>
  );
}

function SocialSignIn() {
  return (
    <div className="social-sign-in">
      <div className="social-divider"><span>или войти через</span></div>
      <div className="social-options">
        {socialProviders.map(({ name, label }) => (
          <button className="social-option" key={name} type="button" aria-label={`Войти через ${label}`}>
            <Image src={`/assets/auth/${name}.svg`} alt="" width={24} height={24} />
          </button>
        ))}
      </div>
      <p className="legal-copy">
        Продолжая, вы соглашаетесь<br />
        с <a href="#terms">условиями использования</a> и <a href="#privacy">Политикой конфиденциальности</a>
      </p>
    </div>
  );
}

export default function Home() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [passwordVisible, setPasswordVisible] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  return (
    <main className={`auth-screen auth-screen-${mode}`}>
      <StatusBar />

      {mode === "login" ? (
        <>
          <BrandLockup login />
          <Image
            className="suitcase-illustration"
            src="/assets/auth/suitcase.png"
            alt="Чемодан с дорожными наклейками и билетами"
            width={180}
            height={180}
            priority
          />

          <section className="login-content" aria-label="Вход в Settle">
            <div className="auth-tabs" role="tablist" aria-label="Выберите форму">
              <button className="auth-tab active" type="button" role="tab" aria-selected="true">Вход</button>
              <button className="auth-tab" type="button" role="tab" aria-selected="false" onClick={() => setMode("signup")}>Регистрация</button>
            </div>
            <form className="login-form" onSubmit={handleSubmit}>
              <div className="login-fields">
                <TextField kind="email" mode={mode} />
                <TextField kind="password" mode={mode} visible={passwordVisible} onToggleVisibility={() => setPasswordVisible(!passwordVisible)} />
              </div>
              <button className="forgot-password" type="button">Забыли пароль?</button>
              <Button className="auth-submit login-submit" type="submit">
                <Image src="/assets/auth/arrow-right.svg" alt="" width={24} height={24} />
                <span>Войти</span>
              </Button>
            </form>
          </section>
        </>
      ) : (
        <>
          <button className="back-button" type="button" aria-label="Назад ко входу" onClick={() => setMode("login")}>
            <Image src="/assets/auth/back-arrow.svg" alt="" width={32} height={32} />
          </button>
          <BrandLockup login={false} />
          <form className="signup-form" onSubmit={handleSubmit}>
            <div className="signup-fields">
              <TextField kind="name" mode={mode} />
              <TextField kind="email" mode={mode} />
              <TextField kind="password" mode={mode} visible={passwordVisible} onToggleVisibility={() => setPasswordVisible(!passwordVisible)} />
            </div>
            <p className="password-hint" id="password-hint">Минимум 8 символов, включая буквы и цифры</p>
            <Button className="auth-submit signup-submit" type="submit">
              <Image src="/assets/auth/arrow-right.svg" alt="" width={24} height={24} />
              <span>Зарегистрироваться</span>
            </Button>
          </form>
        </>
      )}

      <SocialSignIn />
    </main>
  );
}
