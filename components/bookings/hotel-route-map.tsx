"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { OutdoorRouteArNavigation } from "@/components/bookings/outdoor-route-ar-navigation";
import styles from "@/app/bookings/[id]/entrance/route/route.module.css";
import { confirmsHotelArrival } from "@/lib/bookings/arrival";
import { getExpandedSheetStateFromDrag } from "@/lib/bookings/route-sheet";
import { formatRouteDuration, formatRouteInstruction } from "@/lib/bookings/route-format";
import { getHotelEntryHref } from "@/lib/bookings/routes";

type LatLng = [number, number];
type RouteStep = { action: string; street: string };
type RouteSummary = { distance: string; duration: string; steps: RouteStep[] };
type RouteState = "loading-map" | "ready" | "locating" | "building" | "route" | "error" | "offline";
type RouteError = "permission" | "location" | "service" | null;
export type HotelRouteLandmark = { title: string; coordinates: LatLng };
type RouteApiResponse = {
  destination?: { coordinates: [number, number] };
  origin?: { coordinates: [number, number] };
  route?: {
    coordinates: [number, number][];
    distance: number;
    duration: number;
    steps: { instruction: string; name: string }[];
  };
  error?: string;
};

const LeafletRouteMap = dynamic(() => import("./leaflet-route-map"), { ssr: false });
const OFF_ROUTE_THRESHOLD_METERS = 50;
const REROUTE_MIN_MOVEMENT_METERS = 50;
const REROUTE_COOLDOWN_MS = 60_000;

function formatDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1).replace(".", ",")} км` : `${Math.round(meters)} м`;
}

function distanceMeters(from: LatLng, to: LatLng) {
  const radians = Math.PI / 180;
  const meanLatitude = ((from[0] + to[0]) / 2) * radians;
  const x = (to[1] - from[1]) * radians * 6_371_000 * Math.cos(meanLatitude);
  const y = (to[0] - from[0]) * radians * 6_371_000;
  return Math.hypot(x, y);
}

function distanceToRoute(point: LatLng, route: LatLng[]) {
  const radians = Math.PI / 180;
  const latitudeScale = 6_371_000 * radians;
  const longitudeScale = latitudeScale * Math.cos(point[0] * radians);
  const projected = (coord: LatLng): [number, number] => [coord[1] * longitudeScale, coord[0] * latitudeScale];
  const p = projected(point);
  let minimum = Number.POSITIVE_INFINITY;

  for (let index = 0; index < route.length - 1; index += 1) {
    const a = projected(route[index]);
    const b = projected(route[index + 1]);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared));
    minimum = Math.min(minimum, Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy)));
  }

  return minimum;
}

function locationError(error: GeolocationPositionError): { message: string; kind: RouteError } {
  if (error.code === error.PERMISSION_DENIED) {
    return {
      message: "Разрешите доступ к геолокации, чтобы мы могли построить маршрут до отеля",
      kind: "permission",
    };
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return { message: "Не удалось определить местоположение. Проверьте настройки геолокации и попробуйте снова.", kind: "location" };
  }
  return { message: "Поиск местоположения занял слишком много времени. Попробуйте снова.", kind: "location" };
}

export function HotelRouteMap({
  bookingId,
  hotelName,
  destination,
  destinationCoordinates,
  testMode,
  backHref,
  landmarks = [],
}: {
  bookingId: string;
  hotelName: string;
  destination: string;
  destinationCoordinates: LatLng | null;
  testMode: boolean;
  backHref: string;
  landmarks?: HotelRouteLandmark[];
}) {
  const router = useRouter();
  const [routeState, setRouteState] = useState<RouteState>("loading-map");
  const [message, setMessage] = useState("");
  const [routeError, setRouteError] = useState<RouteError>(null);
  const [origin, setOrigin] = useState("");
  const [destinationPoint, setDestinationPoint] = useState<LatLng | null>(destinationCoordinates);
  const [currentPosition, setCurrentPosition] = useState<LatLng | null>(null);
  const [routeLine, setRouteLine] = useState<LatLng[] | null>(null);
  const [summary, setSummary] = useState<RouteSummary | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(testMode);
  const [outdoorArActive, setOutdoorArActive] = useState(false);
  const [destinationReady, setDestinationReady] = useState(false);
  const [recenterRequest, setRecenterRequest] = useState(0);
  const watchIdRef = useRef<number | null>(null);
  const watchStartedRef = useRef(false);
  const requestInFlightRef = useRef(false);
  const routeLineRef = useRef<LatLng[] | null>(null);
  const lastRouteOriginRef = useRef<LatLng | null>(null);
  const lastRouteRequestAtRef = useRef(0);
  const arrivalHandledRef = useRef(false);
  const sheetPointerStartYRef = useRef<number | null>(null);
  const sheetWasDraggedRef = useRef(false);
  const outdoorArButtonRef = useRef<HTMLButtonElement>(null);

  const apiUrl = `/api/bookings/${encodeURIComponent(bookingId)}/route${testMode ? "?testMode=1" : ""}`;

  const readApiResponse = useCallback(async (body?: Record<string, unknown>) => {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
      cache: "no-store",
    });
    const data = await response.json() as RouteApiResponse;
    if (!response.ok) {
      const error = data.error ?? "route-service-error";
      if (error === "invalid-origin") throw new Error("Не удалось подключиться к карте. Обновите страницу и попробуйте снова.");
      if (error === "missing-api-key") throw new Error("Сервис маршрутов временно недоступен.");
      if (error === "booking-not-found") throw new Error("Бронирование не найдено или недоступно для этого аккаунта.");
      if (error === "origin-not-found") throw new Error("Не удалось найти начальный адрес. Уточните адрес и попробуйте снова.");
      if (error === "destination-not-found") throw new Error("Не удалось определить адрес отеля на карте.");
      if (error === "route-not-found") throw new Error("Пешеходный маршрут между выбранными точками не найден.");
      if (error === "rate-limit") throw new Error("Слишком много запросов маршрута. Подождите минуту и попробуйте снова.");
      if (error === "provider-rate-limit") throw new Error("Сервис маршрутов временно ограничил запросы. Попробуйте позже.");
      if (error === "provider-credentials-or-quota") throw new Error("Сервис маршрутов временно недоступен.");
      if (error === "provider-unavailable") throw new Error("Не удалось получить маршрут. Проверьте подключение и попробуйте снова.");
      throw new Error("Не удалось получить данные маршрута. Попробуйте снова.");
    }
    return data;
  }, [apiUrl]);

  const buildRoute = useCallback(async (point: LatLng, address?: string) => {
    if (!navigator.onLine) {
      setRouteState("offline");
      setRouteError("service");
      setMessage("Нет подключения к интернету. Проверьте сеть и попробуйте снова.");
      return;
    }
    if (requestInFlightRef.current) return;

    requestInFlightRef.current = true;
    lastRouteRequestAtRef.current = Date.now();
    setRouteState("building");
    setRouteError(null);
    setMessage("");
    if (!routeLineRef.current) {
      setRouteLine(null);
      setSummary(null);
    }

    try {
      const data = await readApiResponse(address
        ? { originAddress: address }
        : { origin: { latitude: point[0], longitude: point[1] } });
      if (!data.destination || !data.origin || !data.route || !data.route.coordinates.length) {
        throw new Error("Пешеходный маршрут между выбранными точками не найден.");
      }
      const resolvedOrigin: LatLng = [data.origin.coordinates[1], data.origin.coordinates[0]];
      const resolvedRoute = data.route.coordinates.map(([longitude, latitude]) => [latitude, longitude] as LatLng);
      setDestinationPoint([data.destination.coordinates[1], data.destination.coordinates[0]]);
      setDestinationReady(true);
      setCurrentPosition(resolvedOrigin);
      setRouteLine(resolvedRoute);
      routeLineRef.current = resolvedRoute;
      lastRouteOriginRef.current = resolvedOrigin;
      setSummary({
        distance: formatDistance(data.route.distance),
        duration: formatRouteDuration(data.route.duration),
        steps: data.route.steps.map((step) => ({ action: step.instruction, street: step.name })).filter((step) => step.action),
      });
      setRouteState("route");
    } catch (error) {
      setRouteState(navigator.onLine ? "error" : "offline");
      setRouteError("service");
      setMessage(error instanceof Error ? error.message : "Не удалось построить пешеходный маршрут.");
    } finally {
      requestInFlightRef.current = false;
    }
  }, [readApiResponse]);

  const stopWatchingLocation = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const startWatchingLocation = useCallback(() => {
    if (!navigator.onLine) {
      setRouteState("offline");
      setRouteError("service");
      setMessage("Нет подключения к интернету. Проверьте сеть и попробуйте снова.");
      return;
    }
    if (!navigator.geolocation) {
      setRouteState("error");
      setRouteError("location");
      setMessage("Этот браузер не поддерживает определение местоположения.");
      return;
    }

    stopWatchingLocation();
    watchStartedRef.current = true;
    setRouteState("locating");
    setRouteError(null);
    setMessage("");
    watchIdRef.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const point: LatLng = [coords.latitude, coords.longitude];
        setCurrentPosition(point);
        if (
          !testMode
          && !arrivalHandledRef.current
          && destinationPoint
          && confirmsHotelArrival(point, coords.accuracy, destinationPoint)
        ) {
          arrivalHandledRef.current = true;
          stopWatchingLocation();
          router.replace(getHotelEntryHref(bookingId));
          return;
        }
        if (!navigator.onLine) {
          setRouteState("offline");
          setRouteError("service");
          setMessage("Нет подключения к интернету. Проверьте сеть и повторите построение маршрута.");
          return;
        }
        const route = routeLineRef.current;
        if (!route) {
          if (!requestInFlightRef.current && Date.now() - lastRouteRequestAtRef.current >= REROUTE_COOLDOWN_MS) {
            void buildRoute(point);
          }
          return;
        }

        const lastOrigin = lastRouteOriginRef.current;
        const offRoute = distanceToRoute(point, route) > OFF_ROUTE_THRESHOLD_METERS;
        const movedEnough = lastOrigin !== null && distanceMeters(point, lastOrigin) > REROUTE_MIN_MOVEMENT_METERS;
        const cooldownPassed = Date.now() - lastRouteRequestAtRef.current >= REROUTE_COOLDOWN_MS;
        if (offRoute && movedEnough && cooldownPassed && !requestInFlightRef.current) void buildRoute(point);
      },
      (error) => {
        const result = locationError(error);
        watchStartedRef.current = false;
        setRouteState("error");
        setRouteError(result.kind);
        setMessage(result.message);
        if (error.code === error.PERMISSION_DENIED) stopWatchingLocation();
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5_000 },
    );
  }, [bookingId, buildRoute, destinationPoint, router, stopWatchingLocation, testMode]);

  useEffect(() => {
    let active = true;
    if (destinationCoordinates) {
      setDestinationReady(true);
      setRouteState("ready");
      return () => { active = false; };
    }
    void readApiResponse().then((data) => {
      if (!active || !data.destination) return;
      setDestinationPoint([data.destination.coordinates[1], data.destination.coordinates[0]]);
      setDestinationReady(true);
      setRouteState("ready");
      setMessage("");
    }).catch((error: unknown) => {
      if (!active) return;
      setRouteState(navigator.onLine ? "error" : "offline");
      setRouteError("service");
      setMessage(error instanceof Error ? error.message : "Не удалось загрузить карту.");
    });
    return () => { active = false; };
  }, [destinationCoordinates, readApiResponse]);

  useEffect(() => {
    if (testMode || !destinationReady || watchStartedRef.current) return;
    watchStartedRef.current = true;
    startWatchingLocation();
    return () => {
      stopWatchingLocation();
      watchStartedRef.current = false;
    };
  }, [destinationReady, startWatchingLocation, stopWatchingLocation, testMode]);

  useEffect(() => () => stopWatchingLocation(), [stopWatchingLocation]);

  useEffect(() => {
    const handleOffline = () => {
      setRouteState("offline");
      setRouteError("service");
      setMessage("Нет подключения к интернету. Проверьте сеть и повторите построение маршрута.");
    };
    const handleOnline = () => {
      setMessage("");
      setRouteError(null);
      setRouteState(destinationPoint ? "ready" : "loading-map");
      if (!testMode && destinationReady) {
        watchStartedRef.current = false;
        startWatchingLocation();
      }
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [destinationPoint, destinationReady, startWatchingLocation, testMode]);

  const requestTestRoute = useCallback(async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const address = origin.trim();
    if (!address) {
      setRouteState("error");
      setRouteError("service");
      setMessage("Укажите реальный адрес начальной точки тестового маршрута.");
      return;
    }
    await buildRoute([0, 0], address);
  }, [buildRoute, origin]);

  const retry = useCallback(() => {
    if (routeError === "permission" || routeError === "location" || !currentPosition) {
      watchStartedRef.current = false;
      startWatchingLocation();
      return;
    }
    void buildRoute(currentPosition);
  }, [buildRoute, currentPosition, routeError, startWatchingLocation]);

  const recenterMap = useCallback(() => {
    if (!currentPosition) {
      retry();
      return;
    }
    setRecenterRequest((request) => request + 1);
  }, [currentPosition, retry]);

  const statusText = routeState === "loading-map"
    ? "Загружаем карту…"
    : routeState === "locating"
      ? "Определяем ваше местоположение…"
      : routeState === "building"
        ? "Строим маршрут…"
        : "";
  const isPermissionError = routeError === "permission";
  const isLocationError = routeError === "location";
  const hasCompactError = Boolean(routeError) || routeState === "offline";

  const onSheetPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    sheetPointerStartYRef.current = event.clientY;
    sheetWasDraggedRef.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onSheetPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const startY = sheetPointerStartYRef.current;
    if (startY !== null && Math.abs(event.clientY - startY) > 8) sheetWasDraggedRef.current = true;
  };
  const onSheetPointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    const startY = sheetPointerStartYRef.current;
    if (startY === null) return;
    const deltaY = event.clientY - startY;
    if (Math.abs(deltaY) >= 28) {
      setSheetExpanded((current) => getExpandedSheetStateFromDrag(deltaY, current));
      sheetWasDraggedRef.current = true;
    }
    sheetPointerStartYRef.current = null;
  };
  const toggleSheet = () => {
    if (sheetWasDraggedRef.current) {
      sheetWasDraggedRef.current = false;
      return;
    }
    setSheetExpanded((expanded) => !expanded);
  };
  const closeOutdoorAr = useCallback(() => {
    setOutdoorArActive(false);
    window.requestAnimationFrame(() => outdoorArButtonRef.current?.focus());
  }, []);

  return (
    <>
      <section className={styles.mapArea} aria-label={`Карта маршрута до отеля ${hotelName}`} aria-hidden={outdoorArActive}>
        {destinationPoint ? (
          <LeafletRouteMap
            destination={destinationPoint}
            origin={currentPosition}
            route={routeLine}
            landmarks={landmarks}
            hotelName={hotelName}
            routeDistance={summary?.distance ?? null}
            routeDuration={summary?.duration ?? null}
            recenterRequest={recenterRequest}
          />
        ) : <div className={styles.mapCanvas} />}
        <span className={styles.orsAttribution}>
          © openrouteservice.org by HeiGIT | Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>
        </span>
        {routeState === "offline" && <div className={styles.mapFallback}><p>{message || "Нет подключения к интернету. Карта и маршрут временно недоступны."}</p></div>}
        {routeState === "error" && !destinationPoint && <div className={styles.mapFallback}><p role="alert">{message}</p></div>}
        <div className={`status-bar ${styles.statusBar}`} aria-hidden="true">
          <span className="status-time">9:41</span>
          <span className="status-indicators"><span className="cell-bars"><i /><i /><i /><i /></span><Image src="/assets/bookings/details/wifi.svg" alt="" width={19} height={14} /><span className="battery"><i /></span></span>
        </div>
        <header className={styles.header}><h1>Расположение на карте</h1></header>
        <Link className={styles.back} href={backHref} aria-label="Вернуться к поиску входа"><Image src="/assets/bookings/details/back-arrow.svg" alt="" width={32} height={32} /></Link>
        {destinationPoint && <button className={styles.recenter} type="button" onClick={recenterMap} aria-label="Определить мое местоположение" disabled={routeState === "locating" || routeState === "building"}>
          <Image src="/assets/bookings/map-navigation.svg" alt="" width={19} height={17} />
        </button>}
      </section>

      <section className={`${styles.sheet} ${summary ? styles.sheetWithRoute : ""} ${sheetExpanded ? styles.sheetExpanded : styles.sheetCollapsed} ${!summary && hasCompactError ? styles.sheetCompact : ""}`} aria-labelledby="route-title" aria-hidden={outdoorArActive}>
        <button
          className={styles.handleButton}
          type="button"
          aria-expanded={sheetExpanded}
          aria-controls="route-sheet-content"
          aria-label={sheetExpanded ? "Свернуть инструкции маршрута" : "Развернуть инструкции маршрута"}
          onClick={toggleSheet}
          onPointerDown={onSheetPointerDown}
          onPointerMove={onSheetPointerMove}
          onPointerUp={onSheetPointerUp}
          onPointerCancel={() => { sheetPointerStartYRef.current = null; }}
        ><span className={styles.handle} aria-hidden="true" /></button>
        <div className={styles.sheetContent} id="route-sheet-content">
          {testMode && <span className={styles.testBadge}>Тестовый режим</span>}
          {isPermissionError ? (
            <div className={styles.locationError}>
              <h2 id="route-title">Разрешите доступ к геолокации</h2>
              <p>Так мы сможем построить маршрут от вашего местоположения до отеля</p>
            </div>
          ) : isLocationError ? (
            <div className={styles.locationError}>
              <h2 id="route-title">Не удалось определить местоположение</h2>
              <p>Попробуйте ещё раз.</p>
            </div>
          ) : (
            <div className={styles.sheetHeading}>
              <h2 id="route-title">Как пройти пешком</h2>
              {summary ? <p className={styles.summary}>Расстояние: {summary.distance}, примерно {summary.duration}</p> : statusText && <p className={styles.summary} aria-live="polite">{statusText}</p>}
            </div>
          )}

          {summary && !sheetExpanded && summary.steps[0] && (
            <p className={styles.collapsedHint}>{formatRouteInstruction(summary.steps[0].action, summary.steps[0].street)}</p>
          )}

          {summary && (
            <div className={styles.instructions} aria-label="Пошаговые инструкции маршрута" aria-live="polite">
              {summary.steps.length ? summary.steps.map((step, index) => <div className={styles.stepGroup} key={`${step.street}-${index}`}>
                <div className={`${styles.step} ${index === 0 ? styles.stepFirst : ""}`}><span className={styles.stepMark} aria-hidden="true" /><p>{formatRouteInstruction(step.action, step.street)}</p></div>
              </div>) : <p className={styles.emptyState}>Маршрут показан на карте. Пошаговые указания для него не предоставлены сервисом.</p>}
            </div>
          )}

          {routeState === "building" && summary && <p className={styles.updating} aria-live="polite">Строим маршрут…</p>}
          {message && !isPermissionError && !isLocationError && <div className={styles.errorBlock} role="alert">
            <p className={styles.alert}>{message}</p>
          </div>}

          {testMode && <form className={styles.testMode} onSubmit={(event) => void requestTestRoute(event)}>
            <label htmlFor="test-origin">Начальный адрес для проверки маршрута</label>
            <input id="test-origin" className={styles.testInput} value={origin} onChange={(event) => setOrigin(event.target.value)} placeholder="Введите реальный адрес" autoComplete="street-address" />
            <button className={styles.testButton} type="submit" disabled={routeState === "locating" || routeState === "building"}>Построить тестовый маршрут</button>
          </form>}

        </div>

        {summary ? (
          <button ref={outdoorArButtonRef} className={styles.bottomAction} type="button" onClick={() => setOutdoorArActive(true)} disabled={!summary.steps.length} aria-label="Включить демонстрационную AR-навигацию до отеля">
            <Image src="/assets/bookings/entrance/arrival-arrow.svg" alt="" width={24} height={24} />
            <span>Включить AR-навигацию</span>
          </button>
        ) : (routeState === "error" || routeState === "offline") && !testMode ? (
          <button className={styles.retryButton} type="button" onClick={retry}>
            <Image src="/assets/bookings/arrow-right.svg" alt="" width={24} height={24} />
            <span>Повторить попытку</span>
          </button>
        ) : null}
      </section>
      {outdoorArActive && summary && <OutdoorRouteArNavigation
        steps={summary.steps.map((step) => formatRouteInstruction(step.action, step.street))}
        distance={summary.distance}
        duration={summary.duration}
        onClose={closeOutdoorAr}
      />}
    </>
  );
}
