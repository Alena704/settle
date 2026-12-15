"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { getCameraFailureKind, requestEnvironmentCamera, type CameraFailureKind } from "@/lib/bookings/room-navigation";
import { getRouteInstructionCardCopy } from "@/lib/bookings/route-sheet";
import { ArInstructionSheet } from "./ar-instruction-sheet";
import { ArDirectionCard, getArDirection } from "./ar-direction-card";
import styles from "./outdoor-route-ar-navigation.module.css";

type CameraState = "loading" | "ready" | "failed" | "text";

const cameraErrors: Record<CameraFailureKind, string> = {
  "permission-denied": "Доступ к камере запрещён. Разрешите его в настройках браузера или продолжите по текстовым инструкциям.",
  "camera-missing": "Камера не найдена на этом устройстве. Вы можете продолжить по текстовым инструкциям.",
  unsupported: "Этот браузер не поддерживает доступ к камере. Вы можете продолжить по текстовым инструкциям.",
  unavailable: "Не удалось включить камеру. Проверьте разрешения и попробуйте ещё раз или продолжите по текстовым инструкциям.",
};

export function OutdoorRouteArNavigation({
  steps,
  distance,
  duration,
  onClose,
}: {
  steps: string[];
  distance: string;
  duration: string;
  onClose: () => void;
}) {
  const [cameraState, setCameraState] = useState<CameraState>("loading");
  const [cameraError, setCameraError] = useState<CameraFailureKind | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [complete, setComplete] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    backButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    let active = true;
    setCameraState("loading");
    setCameraError(null);
    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw Object.assign(new Error("Camera API unavailable"), { name: "NotSupportedError" });
        }
        const stream = await requestEnvironmentCamera(navigator.mediaDevices);
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setCameraState("ready");
      } catch (error) {
        if (!active) return;
        setCameraError(getCameraFailureKind(error instanceof DOMException || error instanceof Error ? error.name : null));
        setCameraState("failed");
      }
    };
    void startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    if (cameraState !== "ready" || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    void videoRef.current.play().catch(() => undefined);
  }, [cameraState]);

  const retryCamera = () => {
    stopCamera();
    setCameraState("loading");
    setAttempt((value) => value + 1);
  };
  const continueWithText = () => {
    stopCamera();
    setCameraState("text");
  };
  const step = steps[stepIndex];
  const finished = complete || stepIndex >= steps.length;
  const instructionCopy = step ? getRouteInstructionCardCopy(step) : null;

  return (
    <section className={styles.overlay} role="dialog" aria-modal="true" aria-label="Демонстрационная AR-навигация до отеля" data-camera-state={cameraState}>
      {cameraState === "ready" && <video ref={videoRef} className={styles.video} autoPlay muted playsInline aria-label="Изображение с камеры телефона" />}
      {cameraState !== "ready" && <div className={styles.placeholder} aria-hidden="true"><span>⌖</span></div>}
      <div className={styles.shade} />
      <div className={styles.statusBar}>
        <div className="status-bar">
          <span className="status-time">9:41</span>
          <span className="status-indicators"><span className="cell-bars"><i /><i /><i /><i /></span><Image src="/assets/bookings/details/wifi.svg" alt="" width={19} height={14} /><span className="battery"><i /></span></span>
        </div>
      </div>
      <header className={styles.header}>
        <button ref={backButtonRef} className={styles.back} type="button" onClick={onClose} aria-label="Вернуться к карте">
          <Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} />
        </button>
        <h1>AR-навигация до отеля</h1>
        <span className={styles.headerSpacer} aria-hidden="true" />
      </header>

      {cameraState === "ready" && step && !finished && (
        <>
          <ArDirectionCard title={instructionCopy!.title} description={instructionCopy!.description} direction={getArDirection(step)} />
          <div className={styles.focusFrame} aria-hidden="true"><span className={styles.focusCorner} /><span className={`${styles.focusCorner} ${styles.focusCornerTopRight}`} /><span className={`${styles.focusCorner} ${styles.focusCornerBottomLeft}`} /><span className={`${styles.focusCorner} ${styles.focusCornerBottomRight}`} /><div className={`${styles.routeArrow} ${styles[`direction${getArDirection(step)}`]}`} data-testid="outdoor-ar-direction-overlay"><RouteArrow /></div></div>
        </>
      )}

      <ArInstructionSheet>
        {steps.length === 0 ? (
          <div className={styles.panelContent}><h2>Нет инструкций маршрута</h2><p>Вернитесь к карте, чтобы продолжить по маршруту.</p><Button className={styles.primary} onClick={onClose}><LeftArrow /> Вернуться к карте</Button></div>
        ) : cameraState === "loading" ? (
          <div className={styles.panelContent}><h2>Подключаем камеру…</h2><p>На телефоне будет запрошен доступ к задней камере.</p></div>
        ) : cameraState === "failed" ? (
          <div className={styles.panelContent}>
            <h2>Камера недоступна</h2>
            <p>{cameraErrors[cameraError ?? "unavailable"]}</p>
            <Button className={styles.primary} onClick={retryCamera}>Повторить попытку <RightArrow /></Button>
            <Button variant="outline" className={styles.secondary} onClick={continueWithText}>Продолжить по инструкциям</Button>
          </div>
        ) : finished ? (
          <div className={styles.panelContent}>
            <p className={styles.eyebrow}>Демонстрационные подсказки завершены</p>
            <h2>Инструкции маршрута завершены</h2>
            <p>Стрелки показывали графические подсказки и не определяли ваше положение в пространстве.</p>
            <Button className={styles.primary} onClick={onClose}><LeftArrow /> Вернуться к карте</Button>
          </div>
        ) : step ? (
          <div className={styles.panelContent}>
            <div className={styles.metrics}><h2>{cameraState === "text" ? "Текстовые инструкции" : "Как пройти до отеля"}</h2><p>{distance} · {duration}</p></div>
            <p className={styles.stepCount}>/ {stepIndex + 1} из {steps.length}</p>
            <p className={styles.stepText}>{step}</p>
            <p className={styles.note}>Подсказки основаны на маршруте карты и не отслеживают положение в пространстве.</p>
            <div className={styles.actions}>
              <Button variant="outline" className={styles.secondary} onClick={() => setStepIndex((value) => Math.max(0, value - 1))} disabled={stepIndex === 0}><LeftArrow /> Назад</Button>
              {stepIndex === steps.length - 1 ? (
                <Button className={styles.primary} onClick={() => setComplete(true)}>Готово <RightArrow /></Button>
              ) : (
                <Button className={styles.primary} onClick={() => setStepIndex((value) => Math.min(steps.length - 1, value + 1))}>Далее <RightArrow /></Button>
              )}
            </div>
            {cameraState === "text" && <Button variant="outline" className={styles.cameraAction} onClick={retryCamera}>Включить камеру</Button>}
          </div>
        ) : null}
      </ArInstructionSheet>
    </section>
  );
}

function RouteArrow() {
  return <svg viewBox="0 0 32 32" width="32" height="32" fill="none"><path d="M16 28V5m0 0L7 14m9-9 9 9" stroke="currentColor" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" /></svg>;
}

function RightArrow() {
  return <Image src="/assets/bookings/entrance/arrival-arrow.svg" alt="" width={24} height={24} />;
}

function LeftArrow() {
  return <Image className={styles.leftArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={24} height={24} />;
}
