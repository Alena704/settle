"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CornerMarks } from "@/components/bookings/corner-marks";
import { ArInstructionSheet } from "./ar-instruction-sheet";
import { ArDirectionCard, getArDirection } from "./ar-direction-card";
import { Button } from "@/components/ui/button";
import { getCameraFailureKind, requestEnvironmentCamera, type CameraFailureKind, type RoomNavigationStep } from "@/lib/bookings/room-navigation";
import { getRoomOpenHref } from "@/lib/bookings/routes";
import styles from "./room-ar-navigation.module.css";

type CameraState = "loading" | "ready" | "failed" | "text";

const cameraErrors: Record<CameraFailureKind, string> = {
  "permission-denied": "Доступ к камере запрещён. Разрешите его в настройках браузера или продолжите по текстовым инструкциям.",
  "camera-missing": "Камера не найдена на этом устройстве. Вы можете продолжить по текстовым инструкциям.",
  unsupported: "Этот браузер не поддерживает доступ к камере. Вы можете продолжить по текстовым инструкциям.",
  unavailable: "Не удалось включить камеру. Проверьте разрешения и попробуйте ещё раз или продолжите по текстовым инструкциям.",
};

export function RoomArNavigation({
  backHref,
  bookingId,
  roomNumber,
  steps,
}: {
  backHref: string;
  bookingId: string;
  roomNumber: string | null;
  steps: RoomNavigationStep[];
}) {
  const [cameraState, setCameraState] = useState<CameraState>(steps.length ? "loading" : "text");
  const [cameraError, setCameraError] = useState<CameraFailureKind | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [complete, setComplete] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    if (!steps.length) return;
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
        const kind = getCameraFailureKind(error instanceof DOMException || error instanceof Error ? error.name : null);
        setCameraError(kind);
        setCameraState("failed");
      }
    };

    void startCamera();
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [attempt, steps.length]);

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

  const currentStep = steps[stepIndex];
  const isLastStep = stepIndex === steps.length - 1;

  return (
    <main className={styles.screen}>
      <div className={styles.cameraStage} data-camera-state={cameraState}>
        {cameraState === "ready" && <video ref={videoRef} className={styles.video} autoPlay muted playsInline aria-label="Изображение с камеры телефона" />}
        {cameraState !== "ready" && <div className={styles.cameraPlaceholder} aria-hidden="true"><span className={styles.placeholderGlyph}>⌖</span></div>}
        <div className={styles.shade} />
        <div className={styles.statusBar}>
          <div className="status-bar">
            <span className="status-time">9:41</span>
            <span className="status-indicators">
              <span className="cell-bars"><i /><i /><i /><i /></span>
              <Image src="/assets/bookings/details/wifi.svg" alt="" width={19} height={14} />
              <span className="battery"><i /></span>
            </span>
          </div>
        </div>
        <header className={styles.header}>
          <Link className={styles.back} href={backHref} aria-label="Вернуться к поиску номера">
            <Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} />
          </Link>
          <h1>AR-навигация</h1>
          <span className={styles.headerSpacer} aria-hidden="true" />
        </header>

        {cameraState === "ready" && currentStep && !complete && (
          <>
            <ArDirectionCard title={currentStep.title} description={currentStep.description} direction={getArDirection(currentStep.description)} />
            <div className={styles.focusFrame} aria-hidden="true">
              <CornerMarks color="white" classNames={{ topLeft: styles.cornerTopLeft, topRight: styles.cornerTopRight, bottomLeft: styles.cornerBottomLeft, bottomRight: styles.cornerBottomRight }} />
            <div className={styles.arrowTrail} data-direction={getArDirection(currentStep.description)}><ArrowGlyph /><ArrowGlyph /><ArrowGlyph /></div>
            </div>
          </>
        )}

        <ArInstructionSheet>
          {steps.length === 0 ? (
            <div className={styles.panelContent}>
              <h2>AR-навигация недоступна</h2>
              <p>Для этого отеля пока нет демонстрационных инструкций. Вернитесь к поиску номера.</p>
              <Button asChild className={styles.primaryAction}><Link href={backHref}>К поиску номера</Link></Button>
            </div>
          ) : cameraState === "loading" ? (
            <div className={styles.panelContent}><h2>Подключаем камеру…</h2><p>Проверьте, что браузеру разрешён доступ к камере.</p></div>
          ) : cameraState === "failed" ? (
            <div className={styles.panelContent}>
              <h2>Камера недоступна</h2>
              <p>{cameraErrors[cameraError ?? "unavailable"]}</p>
              <div className={styles.errorActions}>
                <Button className={styles.primaryAction} onClick={retryCamera}>Повторить попытку</Button>
                <Button variant="outline" className={styles.secondaryAction} onClick={continueWithText}>Продолжить по инструкциям</Button>
              </div>
            </div>
          ) : complete ? (
            <div className={styles.panelContent}>
              <p className={styles.eyebrow}>Демонстрационный маршрут завершён</p>
              <h2>{roomNumber ? `Вы у номера ${roomNumber}` : "Вы у номера"}</h2>
              <p>Указатели показывали шаги маршрута и не определяли ваше положение внутри отеля.</p>
              <Button asChild className={`${styles.primaryAction} ${styles.arrivalAction}`}><Link href={getRoomOpenHref(bookingId)}>Я у номера <Image src="/assets/bookings/entrance/arrival-arrow.svg" alt="" width={24} height={24} /></Link></Button>
            </div>
          ) : currentStep ? (
            <div className={styles.panelContent}>
              <div className={styles.progressRow}><p className={styles.eyebrow}>{cameraState === "text" ? "Текстовые инструкции" : "Демонстрационная навигация"}</p><span>/ {stepIndex + 1} из {steps.length}</span></div>
              <h2>{currentStep.title}</h2>
              <p>{currentStep.description}</p>
              <p className={styles.note}>Стрелки служат визуальной подсказкой и не отслеживают положение внутри отеля.</p>
              <div className={styles.stepActions}>
                <Button variant="outline" className={styles.secondaryAction} onClick={() => setStepIndex((value) => Math.max(0, value - 1))} disabled={stepIndex === 0}><Image className={styles.leftArrow} src="/assets/bookings/details/arrow-right.svg" alt="" width={24} height={24} /> Назад</Button>
                {isLastStep ? (
                  <Button className={styles.primaryAction} onClick={() => setComplete(true)}>Готово <Image src="/assets/bookings/entrance/arrival-arrow.svg" alt="" width={24} height={24} /></Button>
                ) : (
                  <Button className={styles.primaryAction} onClick={() => setStepIndex((value) => Math.min(steps.length - 1, value + 1))}>Далее <Image src="/assets/bookings/entrance/arrival-arrow.svg" alt="" width={20} height={20} /></Button>
                )}
              </div>
              {cameraState === "text" && <Button variant="outline" className={styles.cameraAction} onClick={retryCamera}>Включить камеру</Button>}
            </div>
          ) : null}
        </ArInstructionSheet>
      </div>
    </main>
  );
}

function ArrowGlyph() {
  return <svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true"><path d="M5 22 16 11l11 11" stroke="currentColor" strokeWidth="3" strokeLinecap="square" strokeLinejoin="miter" /></svg>;
}
