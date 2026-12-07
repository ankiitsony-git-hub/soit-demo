"use client";

import { useEffect, useMemo, useRef, useCallback, useState } from "react";
import Image, { getImageProps } from "next/image";
import { useGesture, useDrag } from "@use-gesture/react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import {
  motion,
  animate,
  useMotionValue,
  useTransform,
  useMotionValueEvent,
  useReducedMotion,
  type MotionValue,
  type AnimationPlaybackControls,
  type PanInfo,
  AnimatePresence,
} from "framer-motion";

// --- Types & Interfaces ---

type ImageItem =
  | string
  | { src: string; alt?: string; title?: string; description?: string };
type ViewMode = "dome" | "stack" | "scroll" | "bento" | "journal";

function normalizeCardItem(item: ImageItem) {
  if (typeof item === "string") {
    return { src: item, alt: "", title: "" };
  }
  return {
    src: item.src || "",
    alt: item.alt || item.title || "",
    title: item.title || item.alt || "",
  };
}

// --- ICONS ---
const Icons = {
  Dome: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </svg>
  ),
  Stack: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m2 14 10 10 10-10" />
      <path d="m12 2 10 10-10 10L2 12Z" />
      <path d="m2 10 10 10 10-10" transform="translate(0 -4)" />
    </svg>
  ),
  Scroll: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <path d="M2 10h20" />
    </svg>
  ),
  Bento: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </svg>
  ),
  Journal: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  ),
};

// --- 1. DOME GALLERY LOGIC ---

type DomeGalleryProps = {
  images?: ImageItem[];
  fit?: number;
  fitBasis?: "auto" | "min" | "max" | "width" | "height";
  minRadius?: number;
  maxRadius?: number;
  padFactor?: number;
  overlayBlurColor?: string;
  maxVerticalRotationDeg?: number;
  dragSensitivity?: number;
  enlargeTransitionMs?: number;
  segments?: number;
  dragDampening?: number;
  openedImageWidth?: string;
  openedImageHeight?: string;
  imageBorderRadius?: string;
  openedImageBorderRadius?: string;
  grayscale?: boolean;
  autoRotateSpeed?: number;
  autoRotateDelay?: number;
};

type ItemDef = {
  src: string;
  alt: string;
  title: string;
  description: string;
  x: number;
  y: number;
  sizeX: number;
  sizeY: number;
};

const DEFAULTS = {
  maxVerticalRotationDeg: 15,
  dragSensitivity: 20,
  enlargeTransitionMs: 400,
  segments: 35,
  autoRotateSpeed: 0.05,
  autoRotateDelay: 1000,
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(Math.max(v, min), max);
const normalizeAngle = (d: number) => ((d % 360) + 360) % 360;
const wrapAngleSigned = (deg: number) => {
  const a = (((deg + 180) % 360) + 360) % 360;
  return a - 180;
};
const getDataNumber = (el: HTMLElement, name: string, fallback: number) => {
  const attr = el.dataset[name] ?? el.getAttribute(`data-${name}`);
  const n = attr == null ? NaN : parseFloat(attr);
  return Number.isFinite(n) ? n : fallback;
};

function buildItems(pool: ImageItem[], seg: number): ItemDef[] {
  const xCols = Array.from({ length: seg }, (_, i) => -37 + i * 2);
  const evenYs = [-4, -2, 0, 2, 4];
  const oddYs = [-3, -1, 1, 3, 5];

  const coords = xCols.flatMap((x, c) => {
    const ys = c % 2 === 0 ? evenYs : oddYs;
    return ys.map((y) => ({ x, y, sizeX: 2, sizeY: 2 }));
  });

  const totalSlots = coords.length;
  if (pool.length === 0)
    return coords.map((c) => ({
      ...c,
      src: "",
      alt: "",
      title: "",
      description: "",
    }));

  const normalizedImages = pool.map((image) => {
    if (typeof image === "string")
      return { src: image, alt: "", title: "", description: "" };
    return {
      src: image.src || "",
      alt: image.alt || image.title || "",
      title: image.title || image.alt || "",
      description: image.description || "",
    };
  });

  const usedImages = Array.from(
    { length: totalSlots },
    (_, i) => normalizedImages[i % normalizedImages.length]! // Use non-null assertion as we know length is > 0
  );

  // Simple shuffle for variety
  for (let i = 1; i < usedImages.length; i++) {
    const current = usedImages[i];
    const prev = usedImages[i - 1];
    
    if (current && prev && current.src === prev.src) {
      for (let j = i + 1; j < usedImages.length; j++) {
        const candidate = usedImages[j];
        if (candidate && candidate.src !== current.src) {
          usedImages[i] = candidate;
          usedImages[j] = current;
          break;
        }
      }
    }
  }

  return coords.map((c, i) => {
     const img = usedImages[i];
     return {
        ...c,
        src: img?.src || "",
        alt: img?.alt || "",
        title: img?.title || "",
        description: img?.description || "",
     };
  });
}

function computeItemBaseRotation(
  offsetX: number,
  offsetY: number,
  sizeX: number,
  sizeY: number,
  segments: number,
) {
  const unit = 360 / segments / 2;
  const rotateY = unit * (offsetX + (sizeX - 1) / 2);
  const rotateX = unit * (offsetY - (sizeY - 1) / 2);
  return { rotateX, rotateY };
}

function DomeGallery({
  images = [],
  fit = 0.5,
  fitBasis = "auto",
  minRadius = 600,
  maxRadius = Infinity,
  padFactor = 0.25,
  overlayBlurColor = "#f9fafb",
  maxVerticalRotationDeg = DEFAULTS.maxVerticalRotationDeg,
  dragSensitivity = DEFAULTS.dragSensitivity,
  enlargeTransitionMs = DEFAULTS.enlargeTransitionMs,
  segments = DEFAULTS.segments,
  dragDampening = 2,
  imageBorderRadius = "12px",
  openedImageBorderRadius = "16px",
  grayscale = false,
  autoRotateSpeed = DEFAULTS.autoRotateSpeed,
  autoRotateDelay = DEFAULTS.autoRotateDelay,
}: DomeGalleryProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const sphereRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const focusedElRef = useRef<HTMLElement | null>(null);
  const originalTilePositionRef = useRef<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  const rotationRef = useRef({ x: 0, y: 0 });
  const startRotRef = useRef({ x: 0, y: 0 });
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggingRef = useRef(false);
  const cancelTapRef = useRef(false);
  const movedRef = useRef(false);
  const inertiaRAF = useRef<number | null>(null);
  const pointerTypeRef = useRef<"mouse" | "pen" | "touch">("mouse");
  const tapTargetRef = useRef<HTMLElement | null>(null);
  const openingRef = useRef(false);
  const openStartedAtRef = useRef(0);
  const lastDragEndAt = useRef(0);
  const scrollLockedRef = useRef(false);
  const autoRotateRAFRef = useRef<number | null>(null);
  const autoRotateTimeoutRef = useRef<number | null>(null);
  const isAutoRotatingRef = useRef(false);

  const lockScroll = useCallback(() => {
    if (scrollLockedRef.current) return;
    scrollLockedRef.current = true;
    document.body.classList.add("dg-scroll-lock");
  }, []);

  const unlockScroll = useCallback(() => {
    if (!scrollLockedRef.current) return;
    if (rootRef.current?.getAttribute("data-enlarging") === "true") return;
    scrollLockedRef.current = false;
    document.body.classList.remove("dg-scroll-lock");
  }, []);

  const items = useMemo(() => buildItems(images, segments), [images, segments]);

  const applyTransform = (xDeg: number, yDeg: number) => {
    const el = sphereRef.current;
    if (el) {
      el.style.transform = `translateZ(calc(var(--radius) * -1)) rotateX(${xDeg}deg) rotateY(${yDeg}deg)`;
    }
  };

  const lockedRadiusRef = useRef<number | null>(null);

  const stopAutoRotation = useCallback(() => {
    if (autoRotateRAFRef.current) {
      cancelAnimationFrame(autoRotateRAFRef.current);
      autoRotateRAFRef.current = null;
    }
    if (autoRotateTimeoutRef.current) {
      clearTimeout(autoRotateTimeoutRef.current);
      autoRotateTimeoutRef.current = null;
    }
    isAutoRotatingRef.current = false;
  }, []);

  const startAutoRotation = useCallback(() => {
    if (
      isAutoRotatingRef.current ||
      focusedElRef.current ||
      draggingRef.current
    ) {
      return;
    }
    const step = () => {
      if (focusedElRef.current || draggingRef.current) {
        stopAutoRotation();
        return;
      }
      const nextY = wrapAngleSigned(rotationRef.current.y + autoRotateSpeed);
      rotationRef.current = { x: rotationRef.current.x, y: nextY };
      applyTransform(rotationRef.current.x, nextY);
      autoRotateRAFRef.current = requestAnimationFrame(step);
    };
    stopAutoRotation();
    isAutoRotatingRef.current = true;
    autoRotateRAFRef.current = requestAnimationFrame(step);
  }, [autoRotateSpeed, stopAutoRotation]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const ro = new ResizeObserver((entries) => {
      if (!entries[0]) return;
      const cr = entries[0].contentRect;
      const w = Math.max(1, cr.width),
        h = Math.max(1, cr.height);
      const minDim = Math.min(w, h),
        maxDim = Math.max(w, h),
        aspect = w / h;
      let basis: number;
      switch (fitBasis) {
        case "min":
          basis = minDim;
          break;
        case "max":
          basis = maxDim;
          break;
        case "width":
          basis = w;
          break;
        case "height":
          basis = h;
          break;
        default:
          basis = aspect >= 1.3 ? w : minDim;
      }
      let radius = basis * fit;
      const heightGuard = h * 1.35;
      radius = Math.min(radius, heightGuard);
      radius = clamp(radius, minRadius, maxRadius);
      lockedRadiusRef.current = Math.round(radius);
      const viewerPad = Math.max(8, Math.round(minDim * padFactor));
      root.style.setProperty("--radius", `${lockedRadiusRef.current}px`);
      root.style.setProperty("--viewer-pad", `${viewerPad}px`);
      root.style.setProperty("--overlay-blur-color", overlayBlurColor);
      root.style.setProperty("--tile-radius", imageBorderRadius);
      root.style.setProperty("--enlarge-radius", openedImageBorderRadius);
      root.style.setProperty(
        "--image-filter",
        grayscale ? "grayscale(1)" : "none",
      );
      applyTransform(rotationRef.current.x, rotationRef.current.y);
    });
    ro.observe(root);
    return () => ro.disconnect();
  }, [
    fit,
    fitBasis,
    minRadius,
    maxRadius,
    padFactor,
    overlayBlurColor,
    grayscale,
    imageBorderRadius,
    openedImageBorderRadius,
  ]);

  useEffect(() => {
    startAutoRotation();
    return () => stopAutoRotation();
  }, [startAutoRotation, stopAutoRotation]);

  const stopInertia = useCallback(() => {
    if (inertiaRAF.current) {
      cancelAnimationFrame(inertiaRAF.current);
      inertiaRAF.current = null;
    }
  }, []);

  const startInertia = useCallback(
    (vx: number, vy: number) => {
      const MAX_V = 1.4;
      let vX = clamp(vx, -MAX_V, MAX_V) * 80;
      let vY = clamp(vy, -MAX_V, MAX_V) * 80;
      let frames = 0;
      const d = clamp(dragDampening ?? 0.6, 0, 1);
      const frictionMul = 0.94 + 0.055 * d;
      const stopThreshold = 0.015 - 0.01 * d;
      const maxFrames = Math.round(90 + 270 * d);

      const step = () => {
        vX *= frictionMul;
        vY *= frictionMul;
        if (Math.abs(vX) < stopThreshold && Math.abs(vY) < stopThreshold) {
          inertiaRAF.current = null;
          if (!focusedElRef.current && !draggingRef.current) {
            autoRotateTimeoutRef.current = window.setTimeout(
              startAutoRotation,
              autoRotateDelay,
            );
          }
          return;
        }
        if (++frames > maxFrames) {
          inertiaRAF.current = null;
          if (!focusedElRef.current && !draggingRef.current) {
            autoRotateTimeoutRef.current = window.setTimeout(
              startAutoRotation,
              autoRotateDelay,
            );
          }
          return;
        }
        const nextX = clamp(
          rotationRef.current.x - vY / 200,
          -maxVerticalRotationDeg,
          maxVerticalRotationDeg,
        );
        const nextY = wrapAngleSigned(rotationRef.current.y + vX / 200);
        rotationRef.current = { x: nextX, y: nextY };
        applyTransform(nextX, nextY);
        inertiaRAF.current = requestAnimationFrame(step);
      };
      stopInertia();
      if (autoRotateTimeoutRef.current)
        clearTimeout(autoRotateTimeoutRef.current);
      inertiaRAF.current = requestAnimationFrame(step);
    },
    [
      dragDampening,
      maxVerticalRotationDeg,
      stopInertia,
      startAutoRotation,
      autoRotateDelay,
    ],
  );

  const computeOpenedImageBox = useCallback(
    (mainW: number, mainH: number, natW: number, natH: number) => {
      const pad =
        mainW < 640
          ? 16
          : Math.min(48, Math.round(Math.min(mainW, mainH) * 0.08));
      const maxW = Math.max(120, mainW - pad * 2);
      const maxH = Math.max(120, mainH - pad * 2);

      if (natW > 0 && natH > 0) {
        const scale = Math.min(maxW / natW, maxH / natH, 1);
        const width = Math.round(natW * scale);
        const height = Math.round(natH * scale);
        return {
          width,
          height,
          left: (mainW - width) / 2,
          top: (mainH - height) / 2,
        };
      }

      const fallbackSize = Math.min(maxW, maxH);
      return {
        width: fallbackSize,
        height: fallbackSize,
        left: (mainW - fallbackSize) / 2,
        top: (mainH - fallbackSize) / 2,
      };
    },
    [],
  );

  const openItemFromElement = (el: HTMLElement) => {
    if (openingRef.current) return;
    openingRef.current = true;
    openStartedAtRef.current = performance.now();
    lockScroll();
    stopAutoRotation();
    const parent = el.parentElement as HTMLElement;
    focusedElRef.current = el;
    el.setAttribute("data-focused", "true");
    const offsetX = getDataNumber(parent, "offsetX", 0);
    const offsetY = getDataNumber(parent, "offsetY", 0);
    const sizeX = getDataNumber(parent, "sizeX", 2);
    const sizeY = getDataNumber(parent, "sizeY", 2);
    const parentRot = computeItemBaseRotation(
      offsetX,
      offsetY,
      sizeX,
      sizeY,
      segments,
    );
    const parentY = normalizeAngle(parentRot.rotateY);
    const globalY = normalizeAngle(rotationRef.current.y);
    let rotY = -(parentY + globalY) % 360;
    if (rotY < -180) rotY += 360;
    const rotX = -parentRot.rotateX - rotationRef.current.x;
    parent.style.setProperty("--rot-y-delta", `${rotY}deg`);
    parent.style.setProperty("--rot-x-delta", `${rotX}deg`);
    const refDiv = document.createElement("div");
    refDiv.className = "item__image item__image--reference opacity-0";
    refDiv.style.transform = `rotateX(${-parentRot.rotateX}deg) rotateY(${-parentRot.rotateY}deg)`;
    parent.appendChild(refDiv);
    void refDiv.offsetHeight;
    const tileR = refDiv.getBoundingClientRect();
    const mainR = mainRef.current?.getBoundingClientRect();
    const frameR = frameRef.current?.getBoundingClientRect();
    if (!mainR || !frameR || tileR.width <= 0 || tileR.height <= 0) {
      openingRef.current = false;
      focusedElRef.current = null;
      parent.removeChild(refDiv);
      unlockScroll();
      startAutoRotation();
      return;
    }
    originalTilePositionRef.current = {
      left: tileR.left,
      top: tileR.top,
      width: tileR.width,
      height: tileR.height,
    };
    el.style.visibility = "hidden";
    el.style.zIndex = "0";
    const thumbImg = el.querySelector("img") as HTMLImageElement | null;
    const rawSrc = parent.dataset.src || thumbImg?.src || "";
    const rawAlt = parent.dataset.alt || thumbImg?.alt || "";
    const rawTitle = parent.dataset.title || rawAlt || "";
    const rawDesc = parent.dataset.description || "";
    const img = document.createElement("img");
    if (rawSrc.startsWith("/")) {
      const { props: expandedProps } = getImageProps({
        src: rawSrc,
        alt: rawAlt || rawTitle || "Gallery image",
        fill: true,
        sizes: "(max-width: 768px) 95vw, 800px",
      });
      if (expandedProps.sizes) img.sizes = expandedProps.sizes;
      if (expandedProps.srcSet) img.srcset = expandedProps.srcSet;
      img.src = expandedProps.src;
      img.addEventListener(
        "error",
        () => {
          img.removeAttribute("srcset");
          img.src = rawSrc;
        },
        { once: true },
      );
    } else {
      img.src = rawSrc;
    }
    img.alt = rawAlt;
    img.loading = "eager"; // Eager load the expanded image
    img.decoding = "sync";
    img.style.cssText = `width:100%; height:100%; object-fit:contain; filter:${grayscale ? "grayscale(1)" : "none"};`;

    const initialNatW =
      img.complete && img.naturalWidth > 0
        ? img.naturalWidth
        : thumbImg && thumbImg.complete && thumbImg.naturalWidth > 0
          ? thumbImg.naturalWidth
          : 0;
    const initialNatH =
      img.complete && img.naturalHeight > 0
        ? img.naturalHeight
        : thumbImg && thumbImg.complete && thumbImg.naturalHeight > 0
          ? thumbImg.naturalHeight
          : 0;

    const targetBox = computeOpenedImageBox(
      mainR.width,
      mainR.height,
      initialNatW,
      initialNatH,
    );

    const overlay = document.createElement("div");
    overlay.className = "enlarge";
    overlay.style.cssText = `position:absolute; left:${targetBox.left}px; top:${targetBox.top}px; width:${targetBox.width}px; height:${targetBox.height}px; opacity:0; z-index:30; will-change:transform,opacity; transform-origin:top left; transition:transform ${enlargeTransitionMs}ms ease, opacity ${enlargeTransitionMs}ms ease; border-radius:${openedImageBorderRadius}; overflow:hidden; box-shadow:0 10px 30px rgba(0,0,0,.35);`;
    overlay.appendChild(img);

    if (rawTitle) {
      const caption = document.createElement("div");
      caption.className = "gallery-opened-caption";
      const captionInner = document.createElement("div");
      captionInner.className = "gallery-caption-inner";
      const captionTitle = document.createElement("h4");
      captionTitle.className = "gallery-caption-title";
      captionTitle.textContent = rawTitle;
      captionInner.appendChild(captionTitle);
      if (rawDesc) {
        const captionDesc = document.createElement("p");
        captionDesc.className = "gallery-caption-desc";
        captionDesc.textContent = rawDesc;
        captionInner.appendChild(captionDesc);
      }
      caption.appendChild(captionInner);
      overlay.appendChild(caption);
    }

    viewerRef.current!.appendChild(overlay);

    const tx0 = tileR.left - (mainR.left + targetBox.left);
    const ty0 = tileR.top - (mainR.top + targetBox.top);
    const sx0 = tileR.width / targetBox.width;
    const sy0 = tileR.height / targetBox.height;
    const validSx0 = isFinite(sx0) && sx0 > 0 ? sx0 : 1;
    const validSy0 = isFinite(sy0) && sy0 > 0 ? sy0 : 1;
    overlay.style.transform = `translate(${tx0}px, ${ty0}px) scale(${validSx0}, ${validSy0})`;
    setTimeout(() => {
      if (!overlay.parentElement) return;
      overlay.style.opacity = "1";
      overlay.style.transform = "translate(0px, 0px) scale(1, 1)";
      rootRef.current?.setAttribute("data-enlarging", "true");
    }, 16);

    const applyFittedBox = () => {
      if (!overlay.parentElement || !mainRef.current) return;
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return;
      const curMainR = mainRef.current.getBoundingClientRect();
      const fitted = computeOpenedImageBox(
        curMainR.width,
        curMainR.height,
        img.naturalWidth,
        img.naturalHeight,
      );
      overlay.style.transition = `left ${enlargeTransitionMs}ms ease, top ${enlargeTransitionMs}ms ease, width ${enlargeTransitionMs}ms ease, height ${enlargeTransitionMs}ms ease`;
      requestAnimationFrame(() => {
        if (!overlay.parentElement) return;
        overlay.style.left = `${fitted.left}px`;
        overlay.style.top = `${fitted.top}px`;
        overlay.style.width = `${fitted.width}px`;
        overlay.style.height = `${fitted.height}px`;
      });
    };

    if (initialNatW === 0 || initialNatH === 0) {
      img.addEventListener("load", applyFittedBox, { once: true });
    }
  };

  useGesture(
    {
      onDragStart: ({ event }) => {
        if (focusedElRef.current) return;
        stopInertia();
        stopAutoRotation();
        const evt = event as PointerEvent;
        pointerTypeRef.current =
          (evt.pointerType as "mouse" | "pen" | "touch") || "mouse";
        if (pointerTypeRef.current === "touch") evt.preventDefault();
        if (pointerTypeRef.current === "touch") lockScroll();
        draggingRef.current = true;
        cancelTapRef.current = false;
        movedRef.current = false;
        startRotRef.current = { ...rotationRef.current };
        startPosRef.current = { x: evt.clientX, y: evt.clientY };
        const potential = (evt.target as Element).closest?.(
          ".item__image",
        ) as HTMLElement | null;
        tapTargetRef.current = potential || null;
      },
      onDrag: ({
        event,
        last,
        velocity: velArr = [0, 0],
        direction: dirArr = [0, 0],
      }) => {
        if (
          focusedElRef.current ||
          !draggingRef.current ||
          !startPosRef.current
        )
          return;
        const evt = event as PointerEvent;
        if (pointerTypeRef.current === "touch") evt.preventDefault();
        const dxTotal = evt.clientX - startPosRef.current.x;
        const dyTotal = evt.clientY - startPosRef.current.y;
        if (!movedRef.current) {
          const dist2 = dxTotal * dxTotal + dyTotal * dyTotal;
          if (dist2 > 16) movedRef.current = true;
        }
        const nextX = clamp(
          startRotRef.current.x - dyTotal / dragSensitivity,
          -maxVerticalRotationDeg,
          maxVerticalRotationDeg,
        );
        const nextY = startRotRef.current.y + dxTotal / dragSensitivity;
        const cur = rotationRef.current;
        if (cur.x !== nextX || cur.y !== nextY) {
          rotationRef.current = { x: nextX, y: nextY };
          applyTransform(nextX, nextY);
        }
        if (last) {
          draggingRef.current = false;
          let isTap = false;
          if (startPosRef.current) {
            const dx = evt.clientX - startPosRef.current.x;
            const dy = evt.clientY - startPosRef.current.y;
            const dist2 = dx * dx + dy * dy;
            const TAP_THRESH_PX = pointerTypeRef.current === "touch" ? 10 : 6;
            if (dist2 <= TAP_THRESH_PX * TAP_THRESH_PX) isTap = true;
          }
          const [vMagX, vMagY] = velArr;
          const [dirX, dirY] = dirArr;
          const vx = vMagX * dirX;
          const vy = vMagY * dirY;
          if (!isTap && (Math.abs(vx) > 0.005 || Math.abs(vy) > 0.005)) {
            startInertia(vx, vy);
          } else {
            if (!focusedElRef.current) {
              autoRotateTimeoutRef.current = window.setTimeout(
                startAutoRotation,
                autoRotateDelay,
              );
            }
          }
          startPosRef.current = null;
          cancelTapRef.current = !isTap;
          if (isTap && tapTargetRef.current && !focusedElRef.current) {
            openItemFromElement(tapTargetRef.current);
          }
          tapTargetRef.current = null;
          if (cancelTapRef.current)
            setTimeout(() => (cancelTapRef.current = false), 120);
          if (pointerTypeRef.current === "touch") unlockScroll();
          if (movedRef.current) lastDragEndAt.current = performance.now();
          movedRef.current = false;
        }
      },
    },
    { target: mainRef, eventOptions: { passive: false } },
  );

  useEffect(() => {
    const scrim = scrimRef.current;
    if (!scrim) return;
    const close = () => {
      if (performance.now() - openStartedAtRef.current < 250) return;
      const el = focusedElRef.current;
      if (!el) return;
      const parent = el.parentElement as HTMLElement;
      const overlay = viewerRef.current?.querySelector(
        ".enlarge",
      ) as HTMLElement | null;
      if (!overlay) return;
      const refDiv = parent.querySelector(
        ".item__image--reference",
      ) as HTMLElement | null;
      const originalPos = refDiv?.getBoundingClientRect();
      if (!originalPos || !refDiv) {
        overlay.remove();
        if (refDiv) refDiv.remove();
        parent.style.setProperty("--rot-y-delta", `0deg`);
        parent.style.setProperty("--rot-x-delta", `0deg`);
        el.style.visibility = "";
        el.style.zIndex = "0";
        focusedElRef.current = null;
        rootRef.current?.removeAttribute("data-enlarging");
        openingRef.current = false;
        unlockScroll();
        startAutoRotation();
        return;
      }
      const currentRect = overlay.getBoundingClientRect();
      const rootRect = rootRef.current!.getBoundingClientRect();
      const originalPosRelativeToRoot = {
        left: originalPos.left - rootRect.left,
        top: originalPos.top - rootRect.top,
        width: originalPos.width,
        height: originalPos.height,
      };
      const overlayRelativeToRoot = {
        left: currentRect.left - rootRect.left,
        top: currentRect.top - rootRect.top,
        width: currentRect.width,
        height: currentRect.height,
      };
      const animatingOverlay = document.createElement("div");
      animatingOverlay.className = "enlarge-closing";
      animatingOverlay.style.cssText = `
        position: absolute;
        left: ${overlayRelativeToRoot.left}px;
        top: ${overlayRelativeToRoot.top}px;
        width: ${overlayRelativeToRoot.width}px;
        height: ${overlayRelativeToRoot.height}px;
        z-index: 9999;
        border-radius: ${openedImageBorderRadius};
        overflow: hidden;
        box-shadow: 0 10px 30px rgba(0,0,0,.35);
        transition: all ${enlargeTransitionMs}ms ease-out;
        pointer-events: none;
        margin: 0;
        transform: none;
        filter: ${grayscale ? "grayscale(1)" : "none"};
      `;
      const originalImg = overlay.querySelector("img");
      if (originalImg) {
        const img = originalImg.cloneNode() as HTMLImageElement;
        img.style.cssText = "width: 100%; height: 100%; object-fit: contain;";
        animatingOverlay.appendChild(img);
      }
      overlay.remove();
      rootRef.current!.appendChild(animatingOverlay);
      void animatingOverlay.getBoundingClientRect();
      requestAnimationFrame(() => {
        animatingOverlay.style.left = originalPosRelativeToRoot.left + "px";
        animatingOverlay.style.top = originalPosRelativeToRoot.top + "px";
        animatingOverlay.style.width = originalPosRelativeToRoot.width + "px";
        animatingOverlay.style.height = originalPosRelativeToRoot.height + "px";
        animatingOverlay.style.opacity = "0";
      });
      let cleanedUp = false;
      let fallbackTimer = 0;
      const cleanupFinal = () => {
        if (cleanedUp) return;
        cleanedUp = true;
        window.clearTimeout(fallbackTimer);
        animatingOverlay.remove();
        originalTilePositionRef.current = null;
        if (refDiv) refDiv.remove();
        parent.style.transition = "none";
        el.style.transition = "none";
        parent.style.setProperty("--rot-y-delta", `0deg`);
        parent.style.setProperty("--rot-x-delta", `0deg`);
        requestAnimationFrame(() => {
          el.style.visibility = "";
          el.style.opacity = "0";
          el.style.zIndex = "0";
          focusedElRef.current = null;
          rootRef.current?.removeAttribute("data-enlarging");
          requestAnimationFrame(() => {
            parent.style.transition = "";
            el.style.transition = "opacity 300ms ease-out";
            requestAnimationFrame(() => {
              el.style.opacity = "1";
              setTimeout(() => {
                el.style.transition = "";
                el.style.opacity = "";
                openingRef.current = false;
                unlockScroll();
                startAutoRotation();
              }, 300);
            });
          });
        });
      };
      animatingOverlay.addEventListener("transitionend", cleanupFinal, {
        once: true,
      });
      fallbackTimer = window.setTimeout(cleanupFinal, enlargeTransitionMs + 120);
    };
    scrim.addEventListener("click", close);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      scrim.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [
    enlargeTransitionMs,
    openedImageBorderRadius,
    grayscale,
    unlockScroll,
    startAutoRotation,
  ]);

  useEffect(() => {
    return () => {
      document.body.classList.remove("dg-scroll-lock");
      stopAutoRotation();
    };
  }, [stopAutoRotation]);

  const cssStyles = `
.sphere-root { --radius: 520px; --viewer-pad: 72px; --circ: calc(var(--radius) * 3.14); --rot-y: calc((360deg / var(--segments-x)) / 2); --rot-x: calc((360deg / var(--segments-y)) / 2); --item-width: calc(var(--circ) / var(--segments-x)); --item-height: calc(var(--circ) / var(--segments-y)); }
.sphere-root * { box-sizing: border-box; }
.sphere, .sphere-item, .item__image { transform-style: preserve-3d; }
.stage { width: 100%; height: 100%; display: grid; place-items: center; position: absolute; inset: 0; margin: auto; perspective: calc(var(--radius) * 2); perspective-origin: 50% 50%; }
.sphere { transform: translateZ(calc(var(--radius) * -1)); will-change: transform; position: absolute; }
.sphere-item { width: calc(var(--item-width) * var(--item-size-x)); height: calc(var(--item-height) * var(--item-size-y)); position: absolute; top: -999px; bottom: -999px; left: -999px; right: -999px; margin: auto; transform-origin: 50% 50%; backface-visibility: hidden; transition: transform 300ms; transform: rotateY(calc(var(--rot-y) * (var(--offset-x) + ((var(--item-size-x) - 1) / 2)) + var(--rot-y-delta, 0deg))) rotateX(calc(var(--rot-x) * (var(--offset-y) - ((var(--item-size-y) - 1) / 2)) + var(--rot-x-delta, 0deg))) translateZ(var(--radius)); }
.sphere-root[data-enlarging="true"] .scrim { opacity: 1 !important; pointer-events: all !important; }
.item__image { position: absolute; inset: 10px; border-radius: var(--tile-radius, 12px); overflow: hidden; cursor: pointer; backface-visibility: hidden; -webkit-backface-visibility: hidden; transition: transform 300ms; pointer-events: auto; -webkit-transform: translateZ(0); transform: translateZ(0); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); }
.item__image:hover { transform: translateZ(10px) scale(1.05); z-index: 10; }
.item__image--reference { position: absolute; inset: 10px; pointer-events: none; }
.dg-scroll-lock { overflow: hidden; }
.gallery-opened-caption { position: absolute; inset-inline: 0; bottom: 0; background: linear-gradient(to top, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.55) 60%, transparent 100%); padding: 18px 20px; color: #ffffff; pointer-events: none; z-index: 2; border-bottom-left-radius: inherit; border-bottom-right-radius: inherit; }
.gallery-caption-inner { max-width: 100%; }
.gallery-caption-title { font-weight: 700; font-size: 1.125rem; line-height: 1.3; color: #ffffff; text-shadow: 0 2px 4px rgba(0, 0, 0, 0.85); margin: 0; }
.gallery-caption-desc { font-size: 0.875rem; line-height: 1.4; color: #f3f4f6; margin-top: 4px; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85); }
@media (max-width: 768px) {
  .gallery-opened-caption { padding: 10px 14px; }
  .gallery-caption-title { font-size: 0.925rem; }
  .gallery-caption-desc { display: none !important; }
}
`;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: cssStyles }} />
      <div
        ref={rootRef}
        className="sphere-root relative size-full overflow-hidden"
        style={
          {
            "--segments-x": segments,
            "--segments-y": segments,
            "--overlay-blur-color": overlayBlurColor,
            "--tile-radius": imageBorderRadius,
            "--enlarge-radius": openedImageBorderRadius,
            "--image-filter": grayscale ? "grayscale(1)" : "none",
          } as React.CSSProperties
        }
      >
        <main
          ref={mainRef}
          className="
            absolute inset-0 grid place-items-center overflow-hidden
            bg-transparent select-none
          "
          style={{ touchAction: "none", WebkitUserSelect: "none" }}
        >
          <div className="stage">
            <div ref={sphereRef} className="sphere">
              {items.map((it, i) => (
                <div
                  key={`${it.x},${it.y},${i}`}
                  className="sphere-item absolute m-auto"
                  data-src={it.src}
                  data-alt={it.alt}
                  data-title={it.title}
                  data-description={it.description}
                  data-offset-x={it.x}
                  data-offset-y={it.y}
                  data-size-x={it.sizeX}
                  data-size-y={it.sizeY}
                  style={
                    {
                      "--offset-x": it.x,
                      "--offset-y": it.y,
                      "--item-size-x": it.sizeX,
                      "--item-size-y": it.sizeY,
                    } as React.CSSProperties
                  }
                >
                  <div
                    className="
                      item__image absolute block cursor-pointer overflow-hidden
                      bg-white
                    "
                    data-tour={i === 0 ? "gallery-featured-image" : undefined}
                    role="button"
                    tabIndex={0}
                    aria-label={it.alt || "Open image"}
                    onClick={(e) => {
                      if (
                        draggingRef.current ||
                        movedRef.current ||
                        performance.now() - lastDragEndAt.current < 80 ||
                        openingRef.current
                      )
                        return;
                      openItemFromElement(e.currentTarget as HTMLElement);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (
                          draggingRef.current ||
                          movedRef.current ||
                          performance.now() - lastDragEndAt.current < 80 ||
                          openingRef.current
                        )
                          return;
                        openItemFromElement(e.currentTarget as HTMLElement);
                      }
                    }}
                    onPointerUp={(e) => {
                      if (
                        (e.nativeEvent as PointerEvent).pointerType !== "touch"
                      )
                        return;
                      if (
                        draggingRef.current ||
                        movedRef.current ||
                        performance.now() - lastDragEndAt.current < 80 ||
                        openingRef.current
                      )
                        return;
                      openItemFromElement(e.currentTarget as HTMLElement);
                    }}
                  >
                    <Image
                      src={it.src}
                      draggable={false}
                      alt={it.alt}
                      fill
                      loading={i < 40 ? "eager" : "lazy"}
                      fetchPriority={i < 16 ? "high" : "auto"}
                      sizes="(max-width: 768px) 256px, 384px"
                      className="pointer-events-none object-cover"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div
            className="pointer-events-none absolute inset-0 z-3 m-auto"
            style={{
              backgroundImage: `radial-gradient(rgba(235, 235, 235, 0) 65%, var(--overlay-blur-color, ${overlayBlurColor}) 100%)`,
            }}
          />
          <div
            className="
              pointer-events-none absolute inset-x-0 top-0 z-5 h-25 rotate-180
            "
            style={{
              background: `linear-gradient(to bottom, transparent, var(--overlay-blur-color, ${overlayBlurColor}))`,
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 z-5 h-25"
            style={{
              background: `linear-gradient(to bottom, transparent, var(--overlay-blur-color, ${overlayBlurColor}))`,
            }}
          />
          <div
            ref={viewerRef}
            className="
              pointer-events-none absolute inset-0 z-20 flex items-center
              justify-center
            "
            style={{ padding: "var(--viewer-pad)" }}
          >
            <div
              ref={scrimRef}
              className="
                scrim pointer-events-none absolute inset-0 z-10 opacity-0
                transition-opacity duration-500
              "
              style={{
                background: "rgba(0, 0, 0, 0.75)",
                backdropFilter: "blur(5px)",
              }}
            />
            <div
              ref={frameRef}
              className="flex aspect-square max-h-full max-w-full"
              style={{
                borderRadius: `var(--enlarge-radius, ${openedImageBorderRadius})`,
              }}
            />
          </div>
        </main>
      </div>
    </>
  );
}

// --- 2. STACK (DECK) GALLERY LOGIC ---

type CardRotateProps = {
  children: React.ReactNode;
  onSendToBack: () => void;
  sensitivity: number;
  disableDrag?: boolean;
};

function CardRotate({
  children,
  onSendToBack,
  sensitivity,
  disableDrag = false,
}: CardRotateProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useTransform(y, [-100, 100], [60, -60]);
  const rotateY = useTransform(x, [-100, 100], [-60, 60]);

  function handleDragEnd(
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) {
    if (
      Math.abs(info.offset.x) > sensitivity ||
      Math.abs(info.offset.y) > sensitivity
    ) {
      onSendToBack();
    } else {
      x.set(0);
      y.set(0);
    }
  }

  if (disableDrag) {
    return (
      <motion.div
        className="absolute inset-0 cursor-default"
        style={{ x: 0, y: 0 }}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className="absolute inset-0 z-10 cursor-grab"
      style={{ x, y, rotateX, rotateY }}
      drag
      dragConstraints={{ top: 0, right: 0, bottom: 0, left: 0 }}
      dragElastic={0.6}
      whileTap={{ cursor: "grabbing" }}
      onDragEnd={handleDragEnd}
    >
      {children}
    </motion.div>
  );
}

type StackProps = {
  randomRotation?: boolean;
  sensitivity?: number;
  sendToBackOnClick?: boolean;
  images: ImageItem[];
  animationConfig?: { stiffness: number; damping: number };
  autoplay?: boolean;
  autoplayDelay?: number;
  pauseOnHover?: boolean;
};

function StackGallery({
  randomRotation = false,
  sensitivity = 200,
  images = [],
  animationConfig = { stiffness: 260, damping: 20 },
  sendToBackOnClick = false,
  autoplay = false,
  autoplayDelay = 3000,
  pauseOnHover = false,
}: StackProps) {
  const [isPaused, setIsPaused] = useState(false);
  const [stack, setStack] = useState<{ id: number; content: ImageItem }[]>(() =>
    images.map((img, index) => ({ id: index + 1, content: img })),
  );

  const sendToBack = (id: number) => {
    setStack((prev) => {
      const newStack = [...prev];
      const index = newStack.findIndex((card) => card.id === id);
      if (index === -1) return prev;
      const [card] = newStack.splice(index, 1);

      // FIX 1: Ensure card exists before unshifting
      if (card) {
        newStack.unshift(card);
      }
      return newStack;
    });
  };

  useEffect(() => {
    if (autoplay && stack.length > 1 && !isPaused) {
      const interval = setInterval(() => {
        // FIX 2: Safely access the last card
        const lastCard = stack[stack.length - 1];
        if (lastCard) {
          sendToBack(lastCard.id);
        }
      }, autoplayDelay);
      return () => clearInterval(interval);
    }
  }, [autoplay, autoplayDelay, stack, isPaused]);

  return (
    <div
      className="
        relative flex size-full items-center justify-center overflow-hidden
        bg-gray-50
      "
      style={{ perspective: 1000 }}
      onMouseEnter={() => pauseOnHover && setIsPaused(true)}
      onMouseLeave={() => pauseOnHover && setIsPaused(false)}
    >
      <div className="
        relative h-100 w-75
        md:h-125 md:w-100
      ">
        {stack.map((card, index) => {
          const randomRotate = randomRotation ? ((card.id * 37) % 11) - 5 : 0;
          const media = normalizeCardItem(card.content);
          const isTopCard = index === stack.length - 1;

          return (
            <CardRotate
              key={card.id}
              onSendToBack={() => sendToBack(card.id)}
              sensitivity={sensitivity}
              disableDrag={!isTopCard}
            >
              <motion.div
                className="
                  flex size-full flex-col overflow-hidden rounded-2xl border-4
                  border-white bg-white shadow-xl
                "
                onClick={() => sendToBackOnClick && sendToBack(card.id)}
                animate={{
                  rotateZ: (stack.length - index - 1) * 2 + randomRotate,
                  scale: 1 + index * 0.02 - stack.length * 0.02,
                  y: -index * 5 + stack.length * 5,
                  transformOrigin: "50% 100%",
                }}
                initial={false}
                transition={{
                  type: "spring",
                  stiffness: animationConfig.stiffness,
                  damping: animationConfig.damping,
                }}
              >
                <div className="
                  pointer-events-none relative min-h-0 flex-1 overflow-hidden
                ">
                  <Image
                    src={media.src}
                    alt={media.alt || media.title || "Gallery Card"}
                    fill
                    // Only load top visible items eagerly, lazy load deeper cards
                    loading={index >= stack.length - 6 ? "eager" : "lazy"}
                    fetchPriority={index >= stack.length - 3 ? "high" : "low"}
                    className="object-cover"
                    sizes="(max-width: 768px) 256px, 384px"
                  />
                </div>
                {media.title && (
                  <div className="
                    pointer-events-none shrink-0 border-t border-gray-100
                    bg-white px-3 py-2
                  ">
                    <p className="
                      truncate text-xs font-semibold text-gray-900
                      md:text-sm
                    ">
                      {media.title}
                    </p>
                  </div>
                )}
              </motion.div>
            </CardRotate>
          );
        })}
      </div>
    </div>
  );
}

// --- 3. INFINITE SCROLL GALLERY LOGIC ---

function InfiniteScrollGallery({ images }: { images: ImageItem[] }) {
  const normalizedImages = useMemo(() => {
    return images.map(normalizeCardItem);
  }, [images]);

  const duplicatedImages = [...normalizedImages, ...normalizedImages];

  // Maintain the exact previous scroll velocity (which was 40s for 19 items = ~2.1s per item)
  const duration = useMemo(() => {
    return Math.max(40, Math.round((normalizedImages.length / 19) * 40));
  }, [normalizedImages.length]);

  return (
    <>
      <style>{`
        @keyframes scroll-right {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .infinite-scroll {
          animation: scroll-right ${duration}s linear infinite;
        }
        .scroll-container-mask {
          mask: linear-gradient(90deg, transparent 0%, black 10%, black 90%, transparent 100%);
          -webkit-mask: linear-gradient(90deg, transparent 0%, black 10%, black 90%, transparent 100%);
        }
      `}</style>

      <div className="
        relative flex size-full items-center justify-center overflow-hidden
        bg-gray-50
      ">
        <div className="
          relative z-10 flex w-full items-center justify-center py-8
        ">
          <div className="
            scroll-container-mask w-full max-w-[95%] overflow-hidden
          ">
            <div className="
              infinite-scroll flex w-max gap-6
              hover:[animation-play-state:paused]
            ">
              {duplicatedImages.map((item, index) => (
                <div
                  key={index}
                  className="
                    group flex h-64 w-48 shrink-0 flex-col overflow-hidden
                    rounded-xl border-2 border-white bg-white shadow-lg
                    transition-transform duration-300
                    hover:scale-105
                    md:h-96 md:w-72
                  "
                >
                  <div className="relative min-h-0 flex-1 overflow-hidden">
                    <Image
                      src={item.src}
                      alt={item.title || item.alt || "Gallery item"}
                      fill
                      loading={index < 12 ? "eager" : "lazy"}
                      fetchPriority={index < 6 ? "high" : "auto"}
                      className="
                        object-cover transition-transform duration-500
                        group-hover:scale-110
                      "
                      sizes="(max-width: 768px) 256px, 384px"
                    />
                  </div>
                  {item.title && (
                    <div className="
                      shrink-0 border-t border-gray-100 bg-white px-3 py-2
                    ">
                      <p className="
                        line-clamp-2 text-xs/tight font-semibold text-gray-900
                        md:text-sm
                      ">
                        {item.title}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// --- 4. BENTO (GRID) GALLERY LOGIC ---

function BentoGallery({ images }: { images: ImageItem[] }) {
  return (
    <div className="
      custom-scrollbar size-full overflow-y-auto p-4
      md:p-8
    ">
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(0,0,0,0.05);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(0,0,0,0.2);
          border-radius: 10px;
        }
      `}</style>
      <div className="
        grid auto-rows-[150px] grid-cols-2 gap-4
        md:auto-rows-[200px] md:grid-cols-3
        lg:grid-cols-4
      ">
        {images.map((img, idx) => {
          const media = normalizeCardItem(img);

          // Simple logic to create irregular grid items
          const isLarge = idx % 7 === 0 || idx % 11 === 0;
          const isWide = !isLarge && idx % 3 === 0;

          let className = `
            group relative overflow-hidden rounded-xl border border-white/80
            bg-white shadow-sm transition-all duration-300
            hover:shadow-lg
          `;
          if (isLarge) className += " col-span-2 row-span-2";
          else if (isWide) className += " col-span-2 row-span-1";
          else className += " col-span-1 row-span-1";

          return (
            <motion.div
              key={idx}
              className={className}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: Math.min(idx * 0.03, 0.25) }}
            >
              <div className="flex size-full flex-col bg-white">
                <div className="relative min-h-0 flex-1 overflow-hidden">
                  <Image
                    src={media.src}
                    alt={media.alt || media.title || "Gallery Image"}
                    fill
                    loading={idx < 10 ? "eager" : "lazy"}
                    fetchPriority={idx < 4 ? "high" : "auto"}
                    sizes="(max-width: 768px) 256px, 384px"
                    className="
                      object-cover transition-transform duration-500
                      group-hover:scale-110
                    "
                  />
                  <div className="
                    pointer-events-none absolute inset-0 bg-black/0
                    transition-colors duration-300
                    group-hover:bg-black/20
                  " />
                </div>
                {media.title && (
                  <div className="
                    shrink-0 border-t border-gray-100 bg-white px-2.5 py-1.5
                    md:px-3 md:py-2
                  ">
                    <p className="
                      truncate text-[11px] font-semibold text-gray-900
                      md:text-xs
                    ">
                      {media.title}
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// --- 5. JOURNAL (BOOK-FLIP) GALLERY LOGIC ---

type NormalizedJournalImage = {
  src: string;
  alt: string;
  title: string;
  description: string;
};

type JournalLeafTurnState = {
  fromVirtual: number;
  toVirtual: number;
  direction: 1 | -1;
};

const JOURNAL_IMAGE_SIZES = "(max-width: 768px) 85vw, 540px";
const JOURNAL_VISIBLE_OFFSETS = [
  -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
] as const;
const JOURNAL_SPREAD_INPUT = [-8, -1, -0.5, 0, 0.5, 1, 8];
const JOURNAL_LEAF_EASE: [number, number, number, number] = [
  0.32, 0.08, 0.24, 1,
];

function wrapJournalIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

function normalizeJournalImages(pool: ImageItem[]): NormalizedJournalImage[] {
  const result: NormalizedJournalImage[] = [];
  for (const image of pool) {
    if (typeof image === "string") {
      const src = image.trim();
      if (src.length > 0) {
        result.push({ src, alt: "", title: "", description: "" });
      }
      continue;
    }
    const src = (image.src || "").trim();
    if (src.length > 0) {
      result.push({
        src,
        alt: image.alt || image.title || "",
        title: image.title || image.alt || "",
        description: image.description || "",
      });
    }
  }
  return result;
}

function JournalImage({
  src,
  alt,
  fetchPriority,
  className = "",
}: {
  src: string;
  alt: string;
  fetchPriority: "high" | "auto" | "low";
  className?: string;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [useUnoptimized, setUseUnoptimized] = useState(false);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      const el = imgRef.current;
      if (el && el.complete && el.naturalWidth > 0) {
        setLoaded(true);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [src, useUnoptimized]);

  return (
    <>
      {!loaded && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-pulse bg-gray-200/80"
        />
      )}
      <Image
        ref={imgRef}
        src={src}
        alt={alt}
        fill
        loading="eager"
        decoding="sync"
        fetchPriority={fetchPriority}
        sizes={JOURNAL_IMAGE_SIZES}
        unoptimized={useUnoptimized}
        draggable={false}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (!useUnoptimized) {
            setUseUnoptimized(true);
          } else {
            setLoaded(true);
          }
        }}
        className={className}
      />
    </>
  );
}

function JournalPageFace({
  side,
  image,
  fetchPriority,
  roundedClass,
}: {
  side: "left" | "right";
  image: NormalizedJournalImage;
  fetchPriority: "high" | "auto" | "low";
  roundedClass: string;
}) {
  const altText = image.alt || image.title || "Journal spread page";
  const spanPosClass = side === "left" ? "left-0" : "-left-full";

  return (
    <div
      className={`relative size-full overflow-hidden bg-gray-100 ${roundedClass}`}
    >
      <div className={`relative h-full w-[200%] ${spanPosClass}`}>
        <JournalImage
          src={image.src}
          alt={altText}
          fetchPriority={fetchPriority}
          className="pointer-events-none object-cover"
        />
      </div>
      {side === "left" ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-linear-to-l from-gray-900/15 via-gray-900/5 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-2 bg-linear-to-r from-gray-900/10 to-transparent"
          />
        </>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-linear-to-r from-gray-900/15 via-gray-900/5 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-2 bg-linear-to-l from-gray-900/10 to-transparent"
          />
        </>
      )}
    </div>
  );
}

function JournalSpreadCard({
  virtualIndex,
  offset,
  isCenter,
  isHiddenForFlip,
  canNavigate,
  image,
  progress,
  spreadWidth,
  spreadHeight,
  baseHalfClearance,
  slotSpacing,
  onPrev,
  onNext,
  onSelect,
}: {
  virtualIndex: number;
  offset: number;
  isCenter: boolean;
  isHiddenForFlip: boolean;
  canNavigate: boolean;
  image: NormalizedJournalImage;
  progress: MotionValue<number>;
  spreadWidth: number;
  spreadHeight: number;
  baseHalfClearance: number;
  slotSpacing: number;
  onPrev: () => void;
  onNext: () => void;
  onSelect: () => void;
}) {
  const d = useTransform(progress, (p) => virtualIndex - p);
  const outerOffset = baseHalfClearance + 7 * slotSpacing;
  const x = useTransform(d, JOURNAL_SPREAD_INPUT, [
    -outerOffset,
    -baseHalfClearance,
    -(baseHalfClearance * 0.58),
    0,
    baseHalfClearance * 0.58,
    baseHalfClearance,
    outerOffset,
  ]);
  const rotateY = useTransform(
    d,
    JOURNAL_SPREAD_INPUT,
    [75, 75, 42, 0, -42, -75, -75],
  );
  const scale = useTransform(
    d,
    JOURNAL_SPREAD_INPUT,
    [0.75, 0.93, 0.965, 1, 0.965, 0.93, 0.75],
  );
  const zIndex = useTransform(d, (val) => Math.round(100 - Math.abs(val) * 10));
  const cardOpacity = useTransform(d, [-8.6, -8, 0, 8, 8.6], [0, 1, 1, 1, 0]);
  const shadeOpacity = useTransform(
    d,
    [-8, -1, 0, 1, 8],
    [0.34, 0.14, 0, 0.14, 0.34],
  );

  const absOffset = Math.abs(offset);
  const fetchPriority: "high" | "auto" | "low" =
    absOffset <= 1 ? "high" : absOffset <= 3 ? "auto" : "low";
  const labelTitle = image.title || image.alt || "Journal spread";

  return (
    <motion.div
      style={{
        left: "50%",
        top: "50%",
        marginLeft: -spreadWidth / 2,
        marginTop: -spreadHeight / 2,
        width: spreadWidth,
        height: spreadHeight,
        x,
        rotateY,
        scale,
        zIndex,
        opacity: cardOpacity,
        visibility: isHiddenForFlip ? "hidden" : "visible",
        pointerEvents: isHiddenForFlip ? "none" : "auto",
        transformStyle: "preserve-3d",
      }}
      className="group/spread absolute"
    >
      <div className="relative flex size-full rounded-lg bg-white shadow-lg ring-1 ring-gray-900/10">
        <div className="relative h-full w-1/2">
          <JournalPageFace
            side="left"
            image={image}
            fetchPriority={fetchPriority}
            roundedClass="rounded-l-lg"
          />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-px -translate-x-1/2 bg-gray-900/15"
        />
        <div className="relative h-full w-1/2">
          <JournalPageFace
            side="right"
            image={image}
            fetchPriority={fetchPriority}
            roundedClass="rounded-r-lg"
          />
        </div>

        <motion.div
          aria-hidden="true"
          style={{ opacity: shadeOpacity }}
          className="pointer-events-none absolute inset-0 z-20 rounded-lg bg-slate-900"
        />

        {canNavigate && isCenter && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              aria-label="Previous spread"
              className="group/nav absolute inset-y-0 left-0 z-40 flex w-1/2 cursor-pointer items-center justify-start rounded-l-lg pl-2 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none md:pl-3"
            >
              <span className="grid size-8 place-items-center rounded-full bg-white/85 text-gray-800 opacity-0 shadow-md ring-1 ring-gray-900/10 transition-opacity duration-200 group-focus-visible/nav:opacity-100 group-hover/spread:opacity-100 hover:bg-white">
                <ChevronLeft className="size-4" aria-hidden="true" />
              </span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              aria-label="Next spread"
              className="group/nav absolute inset-y-0 right-0 z-40 flex w-1/2 cursor-pointer items-center justify-end rounded-r-lg pr-2 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none md:pr-3"
            >
              <span className="grid size-8 place-items-center rounded-full bg-white/85 text-gray-800 opacity-0 shadow-md ring-1 ring-gray-900/10 transition-opacity duration-200 group-focus-visible/nav:opacity-100 group-hover/spread:opacity-100 hover:bg-white">
                <ChevronRight className="size-4" aria-hidden="true" />
              </span>
            </button>
          </>
        )}

        {canNavigate && !isCenter && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            aria-label={`View ${labelTitle}`}
            className="absolute inset-0 z-40 cursor-pointer rounded-lg focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
          />
        )}
      </div>
    </motion.div>
  );
}

function JournalLeafTurnOverlay({
  fromVirtual,
  toVirtual,
  direction,
  images,
  spreadWidth,
  spreadHeight,
  onComplete,
}: {
  fromVirtual: number;
  toVirtual: number;
  direction: 1 | -1;
  images: NormalizedJournalImage[];
  spreadWidth: number;
  spreadHeight: number;
  onComplete: () => void;
}) {
  const totalSpreads = images.length;
  const lowerVirtual = Math.min(fromVirtual, toVirtual);
  const upperVirtual = Math.max(fromVirtual, toVirtual);
  const leftBaseImage = images[wrapJournalIndex(lowerVirtual, totalSpreads)]!;
  const rightBaseImage = images[wrapJournalIndex(upperVirtual, totalSpreads)]!;

  const leafRotateY = useMotionValue(direction === 1 ? 0 : -180);
  const highlightOpacity = useTransform(
    leafRotateY,
    [-180, -90, 0],
    [0, 0.25, 0],
  );
  const spineFoldOpacity = useTransform(
    leafRotateY,
    [-180, -90, 0],
    [0, 0.28, 0],
  );

  useEffect(() => {
    const startAngle = direction === 1 ? 0 : -180;
    const endAngle = direction === 1 ? -180 : 0;
    leafRotateY.set(startAngle);

    let cancelled = false;
    const ctrl = animate(leafRotateY, endAngle, {
      duration: 0.52,
      ease: JOURNAL_LEAF_EASE,
      onComplete: () => {
        if (!cancelled) {
          onComplete();
        }
      },
    });

    return () => {
      cancelled = true;
      ctrl.stop();
    };
  }, [direction, fromVirtual, toVirtual, leafRotateY, onComplete]);

  return (
    <div
      aria-hidden="true"
      style={{
        left: "50%",
        top: "50%",
        marginLeft: -spreadWidth / 2,
        marginTop: -spreadHeight / 2,
        width: spreadWidth,
        height: spreadHeight,
        zIndex: 120,
        transformStyle: "preserve-3d",
      }}
      className="pointer-events-none absolute"
    >
      <div
        style={{ transformStyle: "preserve-3d" }}
        className="relative size-full rounded-lg shadow-lg ring-1 ring-gray-900/10"
      >
        <div
          style={{ transform: "translateZ(-1px)" }}
          className="absolute inset-y-0 left-0 w-1/2"
        >
          <JournalPageFace
            side="left"
            image={leftBaseImage}
            fetchPriority="high"
            roundedClass="rounded-l-lg"
          />
        </div>
        <div
          style={{ transform: "translateZ(-1px)" }}
          className="absolute inset-y-0 right-0 w-1/2"
        >
          <JournalPageFace
            side="right"
            image={rightBaseImage}
            fetchPriority="high"
            roundedClass="rounded-r-lg"
          />
        </div>

        <motion.div
          style={{ opacity: spineFoldOpacity }}
          className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-10 -translate-x-1/2 bg-linear-to-r from-transparent via-gray-900/70 to-transparent"
        />

        <motion.div
          style={{
            left: "50%",
            top: 0,
            width: "50%",
            height: "100%",
            transformOrigin: "left center",
            transformStyle: "preserve-3d",
            rotateY: leafRotateY,
            zIndex: 30,
          }}
          className="pointer-events-none absolute"
        >
          <div
            style={{ backfaceVisibility: "hidden" }}
            className="absolute inset-0"
          >
            <JournalPageFace
              side="right"
              image={leftBaseImage}
              fetchPriority="high"
              roundedClass="rounded-r-lg"
            />
            <motion.div
              style={{ opacity: highlightOpacity }}
              className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-linear-to-l from-white to-transparent"
            />
          </div>

          <div
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
            className="absolute inset-0"
          >
            <JournalPageFace
              side="left"
              image={rightBaseImage}
              fetchPriority="high"
              roundedClass="rounded-l-lg"
            />
            <motion.div
              style={{ opacity: highlightOpacity }}
              className="pointer-events-none absolute inset-y-0 left-0 z-20 w-10 bg-linear-to-r from-white to-transparent"
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function JournalGallery({ images }: { images: ImageItem[] }) {
  const normalizedImages = useMemo(
    () => normalizeJournalImages(images),
    [images],
  );
  const totalSpreads = normalizedImages.length;

  const stageRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [stageSize, setStageSize] = useState({ width: 960, height: 460 });
  const [activeVirtual, setActiveVirtual] = useState(0);
  const [isAutoplay, setIsAutoplay] = useState(false);
  const [leafTurn, setLeafTurn] = useState<JournalLeafTurnState | null>(null);

  const progress = useMotionValue(0);
  const progressAnimRef = useRef<AnimationPlaybackControls | null>(null);
  const leafTurnRef = useRef<JournalLeafTurnState | null>(null);
  const dragStartProgressRef = useRef(0);
  const dragAllowedRef = useRef(false);
  const lastWheelAtRef = useRef(0);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const { clientWidth, clientHeight } = el;
      if (clientWidth > 0 && clientHeight > 0) {
        setStageSize((prev) =>
          prev.width === clientWidth && prev.height === clientHeight
            ? prev
            : { width: clientWidth, height: clientHeight },
        );
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      progressAnimRef.current?.stop();
      progressAnimRef.current = null;
    };
  }, []);

  useMotionValueEvent(progress, "change", (latest) => {
    const rounded = Math.round(latest);
    setActiveVirtual((prev) => (prev === rounded ? prev : rounded));
  });

  const isMobile = stageSize.width < 768;
  const spreadWidth = Math.round(
    isMobile
      ? clamp(
          Math.min(stageSize.width * 0.8, stageSize.height * 1.19 * 0.82),
          220,
          360,
        )
      : clamp(
          Math.min(stageSize.width * 0.56, stageSize.height * 1.19 * 0.84),
          340,
          560,
        ),
  );
  const spreadHeight = Math.round(spreadWidth / 1.19);
  const baseHalfClearance = isMobile
    ? Math.round(spreadWidth * 0.54)
    : Math.round(spreadWidth * 0.57);
  const slotSpacing = isMobile
    ? clamp(Math.floor((stageSize.width * 0.48 - baseHalfClearance) / 7), 7, 11)
    : clamp(
        Math.floor((stageSize.width * 0.46 - baseHalfClearance) / 7),
        12,
        17,
      );

  const visibleOffsets = useMemo(() => {
    if (totalSpreads <= 1) return [0];
    if (totalSpreads >= JOURNAL_VISIBLE_OFFSETS.length) {
      return [...JOURNAL_VISIBLE_OFFSETS];
    }
    const halfWindow = Math.floor((totalSpreads - 1) / 2);
    return Array.from({ length: halfWindow * 2 + 1 }, (_, k) => k - halfWindow);
  }, [totalSpreads]);

  useEffect(() => {
    if (typeof window === "undefined" || totalSpreads <= 19) return;
    const preloaded: HTMLImageElement[] = [];
    const timers: number[] = [];
    let cancelled = false;
    const visibleSet = new Set(
      visibleOffsets.map((offset) => wrapJournalIndex(offset, totalSpreads)),
    );

    const pendingIndices: number[] = [];
    for (let i = 0; i < totalSpreads; i++) {
      if (!visibleSet.has(i)) pendingIndices.push(i);
    }

    const preloadBatch = (startIdx: number) => {
      if (cancelled || startIdx >= pendingIndices.length) return;
      const batchEnd = Math.min(startIdx + 4, pendingIndices.length);
      for (let k = startIdx; k < batchEnd; k++) {
        const idx = pendingIndices[k]!;
        const item = normalizedImages[idx];
        if (!item) continue;
        const alt = item.alt || item.title || `Journal spread ${idx + 1}`;
        const { props } = getImageProps({
          src: item.src,
          alt,
          fill: true,
          sizes: JOURNAL_IMAGE_SIZES,
        });
        const img = new window.Image();
        if (props.sizes) img.sizes = props.sizes;
        if (props.srcSet) img.srcset = props.srcSet;
        img.src = props.src;
        preloaded.push(img);
      }
      if (batchEnd < pendingIndices.length) {
        const nextTimer = window.setTimeout(() => preloadBatch(batchEnd), 120);
        timers.push(nextTimer);
      }
    };

    const startTimer = window.setTimeout(() => preloadBatch(0), 450);
    timers.push(startTimer);

    return () => {
      cancelled = true;
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
      for (const img of preloaded) {
        img.src = "";
      }
    };
  }, [normalizedImages, totalSpreads, visibleOffsets]);

  const stopAutoplay = useCallback(() => {
    setIsAutoplay(false);
  }, []);

  const handleLeafTurnComplete = useCallback(() => {
    const active = leafTurnRef.current;
    leafTurnRef.current = null;
    if (active) {
      progress.set(active.toVirtual);
    }
    setLeafTurn(null);
  }, [progress]);

  const slideToVirtual = useCallback(
    (target: number) => {
      if (totalSpreads < 2) return;
      if (leafTurnRef.current) {
        progressAnimRef.current?.stop();
        progress.set(leafTurnRef.current.toVirtual);
        leafTurnRef.current = null;
        setLeafTurn(null);
      }
      progressAnimRef.current?.stop();
      if (prefersReducedMotion) {
        progress.set(target);
        return;
      }
      progressAnimRef.current = animate(progress, target, {
        type: "spring",
        stiffness: 240,
        damping: 28,
        mass: 0.9,
      });
    },
    [prefersReducedMotion, progress, totalSpreads],
  );

  const flipToAdjacent = useCallback(
    (direction: 1 | -1) => {
      if (totalSpreads < 2) return;

      let base: number;
      if (leafTurnRef.current) {
        base = leafTurnRef.current.toVirtual;
        progressAnimRef.current?.stop();
        progress.set(base);
        leafTurnRef.current = null;
      } else {
        base = Math.round(progress.get());
      }

      const target = base + direction;

      if (prefersReducedMotion) {
        progressAnimRef.current?.stop();
        progress.set(target);
        return;
      }

      const nextTurn: JournalLeafTurnState = {
        fromVirtual: base,
        toVirtual: target,
        direction,
      };
      leafTurnRef.current = nextTurn;
      setLeafTurn(nextTurn);

      progressAnimRef.current?.stop();
      progressAnimRef.current = animate(progress, target, {
        duration: 0.52,
        ease: JOURNAL_LEAF_EASE,
      });
    },
    [prefersReducedMotion, progress, totalSpreads],
  );

  const pxPerSpread = Math.max(220, spreadWidth);

  const bindDrag = useDrag(
    ({ first, last, movement: [mx], velocity: [vx], direction: [dx] }) => {
      if (first) {
        if (totalSpreads < 2 || leafTurnRef.current) {
          dragAllowedRef.current = false;
          return;
        }
        dragAllowedRef.current = true;
        stopAutoplay();
        progressAnimRef.current?.stop();
        dragStartProgressRef.current = progress.get();
      }
      if (!dragAllowedRef.current || leafTurnRef.current) return;

      if (!last) {
        progress.set(dragStartProgressRef.current - mx / pxPerSpread);
      } else {
        dragAllowedRef.current = false;
        const projected = progress.get() - vx * dx * 0.35;
        slideToVirtual(Math.round(projected));
      }
    },
    { axis: "x", filterTaps: true },
  );

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      if (totalSpreads < 2 || leafTurnRef.current) return;
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX <= absY || absX < 12) return;
      e.preventDefault();

      const now = performance.now();
      if (now - lastWheelAtRef.current < 280) return;
      lastWheelAtRef.current = now;
      stopAutoplay();
      flipToAdjacent(e.deltaX > 0 ? 1 : -1);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [flipToAdjacent, stopAutoplay, totalSpreads]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (totalSpreads < 2) return;
      const target = e.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          target.isContentEditable
        ) {
          return;
        }
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        stopAutoplay();
        flipToAdjacent(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stopAutoplay();
        flipToAdjacent(1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flipToAdjacent, stopAutoplay, totalSpreads]);

  useEffect(() => {
    if (!isAutoplay || totalSpreads < 2) return;
    const delayMs = prefersReducedMotion ? 3200 : 2800;
    const timer = window.setInterval(() => {
      flipToAdjacent(1);
    }, delayMs);
    return () => window.clearInterval(timer);
  }, [flipToAdjacent, isAutoplay, prefersReducedMotion, totalSpreads]);

  if (totalSpreads === 0) {
    return (
      <div className="flex size-full flex-col items-center justify-center bg-white text-sm text-gray-500 select-none">
        No journal pages available.
      </div>
    );
  }

  const activeSpread = wrapJournalIndex(activeVirtual, totalSpreads);
  const currentImage = normalizedImages[activeSpread]!;
  const captionHead = currentImage.title || currentImage.alt;
  const captionText = currentImage.description
    ? captionHead
      ? `${captionHead} — ${currentImage.description}`
      : currentImage.description
    : captionHead;

  const groundShadowWidth = Math.round(spreadWidth * 0.92);
  const groundShadowHeight = Math.max(26, Math.round(spreadHeight * 0.14));
  const groundShadowTop = `calc(50% + ${Math.round(spreadHeight * 0.48)}px)`;

  return (
    <div className="relative flex size-full flex-col justify-between overflow-hidden bg-white select-none">
      {/* Top-Right Autoplay Control */}
      <div className="pointer-events-none absolute top-4 right-4 z-30 md:top-5 md:right-6">
        <button
          type="button"
          onClick={() => {
            if (totalSpreads >= 2) {
              setIsAutoplay((prev) => !prev);
            }
          }}
          disabled={totalSpreads < 2}
          aria-label={isAutoplay ? "Pause autoplay" : "Start autoplay"}
          className={`pointer-events-auto flex size-8 cursor-pointer items-center justify-center rounded-full ring-2 transition-colors focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40 md:size-9 ${
            isAutoplay
              ? "bg-blue-600 text-white ring-blue-600"
              : "bg-gray-100 text-gray-700 ring-gray-200 hover:bg-gray-200/70"
          }`}
        >
          {isAutoplay ? (
            <Pause className="size-4" aria-hidden="true" />
          ) : (
            <Play className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* 3D Stage */}
      <div
        ref={stageRef}
        {...bindDrag()}
        style={{ perspective: isMobile ? "1250px" : "1500px" }}
        className="relative flex-1 touch-pan-y bg-white"
      >
        <div
          aria-hidden="true"
          style={{
            width: groundShadowWidth,
            height: groundShadowHeight,
            top: groundShadowTop,
          }}
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-gray-900/15 blur-xl"
        />

        <div
          style={{ transformStyle: "preserve-3d" }}
          className="relative size-full"
        >
          {visibleOffsets.map((offset) => {
            const virtualIdx = activeVirtual + offset;
            const displayIdx = wrapJournalIndex(virtualIdx, totalSpreads);
            const spreadImage = normalizedImages[displayIdx]!;
            const isHiddenForFlip =
              leafTurn !== null &&
              (virtualIdx === leafTurn.fromVirtual ||
                virtualIdx === leafTurn.toVirtual);

            return (
              <JournalSpreadCard
                key={virtualIdx}
                virtualIndex={virtualIdx}
                offset={offset}
                isCenter={offset === 0}
                isHiddenForFlip={isHiddenForFlip}
                canNavigate={totalSpreads >= 2}
                image={spreadImage}
                progress={progress}
                spreadWidth={spreadWidth}
                spreadHeight={spreadHeight}
                baseHalfClearance={baseHalfClearance}
                slotSpacing={slotSpacing}
                onPrev={() => {
                  stopAutoplay();
                  flipToAdjacent(-1);
                }}
                onNext={() => {
                  stopAutoplay();
                  flipToAdjacent(1);
                }}
                onSelect={() => {
                  stopAutoplay();
                  slideToVirtual(virtualIdx);
                }}
              />
            );
          })}

          {leafTurn && totalSpreads >= 2 && (
            <JournalLeafTurnOverlay
              key={`${leafTurn.fromVirtual}-${leafTurn.toVirtual}`}
              fromVirtual={leafTurn.fromVirtual}
              toVirtual={leafTurn.toVirtual}
              direction={leafTurn.direction}
              images={normalizedImages}
              spreadWidth={spreadWidth}
              spreadHeight={spreadHeight}
              onComplete={handleLeafTurnComplete}
            />
          )}
        </div>
      </div>

      {/* Bottom Caption Strip */}
      <div className="z-20 px-4 pb-3 text-center md:pb-4">
        <p className="mx-auto max-w-2xl truncate text-xs font-medium text-gray-600">
          {captionText}
        </p>
      </div>
    </div>
  );
}

// --- MAIN PAGE COMPONENT ---

export default function Gallery() {
  const [mode, setMode] = useState<ViewMode>("dome");
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = sectionRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(".fade-up"));
    if (targets.length === 0) return;

    const revealAll = () => {
      targets.forEach((el) => el.classList.add("visible"));
    };

    if (typeof IntersectionObserver === "undefined") {
      revealAll();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01 },
    );

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        el.classList.add("visible");
      } else {
        observer.observe(el);
      }
    });

    const fallbackTimer = window.setTimeout(revealAll, 150);

    return () => {
      window.clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, []);

  const facultyImages: ImageItem[] = [
    // --- Part 1: Images in the Active Gallery ---
    {
      src: "/assets/GalleryImages/MainBuilding.jpeg",
      alt: "SoIT Main Academic Building",
      title: "SoIT Main Academic Building",
      description: "Main academic building facade of SoIT campus.",
    },
    {
      src: "/assets/GalleryImages/CBLab.jpeg",
      alt: "Computing & Cyber Laboratory",
      title: "Computing & Cyber Laboratory",
      description: "Students practicing programming inside computer science laboratory.",
    },
    {
      src: "/assets/GalleryImages/DSLab.jpeg",
      alt: "Data Science Laboratory",
      title: "Data Science Laboratory",
      description: "Students working at desktop workstations in lab.",
    },
    {
      src: "/assets/GalleryImages/AlumniMeet.jpeg",
      alt: "Alumni Homecoming Meet",
      title: "Alumni Homecoming Meet",
      description: "Alumni and students gather at campus entrance.",
    },
    {
      src: "/assets/GalleryImages/Convocation.jpeg",
      alt: "Adhyaant Graduation Ceremony (Batch 2021–25)",
      title: "Adhyaant Graduation Ceremony (Batch 2021–25)",
      description: "Graduating students celebrate convocation outside administrative block.",
    },
    {
      src: "/assets/GalleryImages/DeptLib.jpeg",
      alt: "Department Library Reading Hall",
      title: "Department Library Reading Hall",
      description: "Students engaged in group study at library.",
    },
    {
      src: "/assets/GalleryImages/NavniShrivastav.jpeg",
      alt: "Doordarshan MP Vocal Artist Interview",
      title: "Doordarshan MP Vocal Artist Interview",
      description: "Student artist interviewed on Doordarshan television show.",
    },
    {
      src: "/assets/GalleryImages/Office(1).jpeg",
      alt: "Department Administrative Office Desk",
      title: "Department Administrative Office Desk",
      description: "Staff member managing records at office desk.",
    },
    {
      src: "/assets/GalleryImages/SIH_2024.jpeg",
      alt: "Smart India Hackathon 2024 (Internal)",
      title: "Smart India Hackathon 2024 (Internal)",
      description: "Participants and mentors at Smart India Hackathon.",
    },
    {
      src: "/assets/GalleryImages/Prof.jpeg",
      alt: "SoIT Faculty & Department Leadership",
      title: "SoIT Faculty & Department Leadership",
      description: "Department professors and faculty gathered on stage.",
    },
    {
      src: "/assets/GalleryImages/VichaarSangam.jpeg",
      alt: "Vichaar Sangam 2.0 Auditorium Session",
      title: "Vichaar Sangam 2.0 Auditorium Session",
      description: "Speaker addresses students during Vichaar Sangam event.",
    },
    {
      src: "/assets/GalleryImages/Office(2).jpeg",
      alt: "Department Administration Office",
      title: "Department Administration Office",
      description: "Administrative staff working at university office desk.",
    },
    {
      src: "/assets/GalleryImages/Persona2.jpeg",
      alt: "Persona Club Student Team",
      title: "Persona Club Student Team",
      description: "Persona club student team enjoying campus outdoors.",
    },
    {
      src: "/assets/GalleryImages/Raghav.jpeg",
      alt: "Student Leadership Felicitation Ceremony",
      title: "Student Leadership Felicitation Ceremony",
      description: "Student leader receives award at felicitation ceremony.",
    },
    {
      src: "/assets/GalleryImages/Samadhaan.jpeg",
      alt: "Samadhaan 2.0 National Hackathon Winners",
      title: "Samadhaan 2.0 National Hackathon Winners",
      description: "Winning students celebrate national hackathon first prize.",
    },
    {
      src: "/assets/GalleryImages/SapnaChoudhary.jpeg",
      alt: "Student Sports Medalist Felicitation",
      title: "Student Sports Medalist Felicitation",
      description: "Student athlete displays sports medal and certificate.",
    },
    {
      src: "/assets/GalleryImages/SoumyaSingh.jpeg",
      alt: "National Snooker & Billiards Championship",
      title: "National Snooker & Billiards Championship",
      description: "Student competitor playing at national snooker championship.",
    },
    {
      src: "/assets/GalleryImages/TCSDrive.jpeg",
      alt: "TCS On-Campus Placement Drive",
      title: "TCS On-Campus Placement Drive",
      description: "Students attending campus placement recruitment drive briefing.",
    },
    {
      src: "/images/deeksharambh.JPG",
      alt: "Deeksharambh Student Induction Program",
      title: "Deeksharambh Student Induction Program",
      description: "Freshers attend orientation program in college auditorium.",
    },

    // --- Part 2: Additional Campus Gallery Images ---
    {
      src: "/assets/GalleryImages/adhyaant-1.jpeg",
      alt: "Adhyaant Convocation Batch Photo",
      title: "Adhyaant Convocation Batch Photo",
      description: "Graduating batch poses outside university administrative block.",
    },
    {
      src: "/assets/GalleryImages/Adhyaant.jpeg",
      alt: "Adhyaant Graduation Ceremony",
      title: "Adhyaant Graduation Ceremony",
      description: "Graduating students celebrate convocation outside administrative block.",
    },
    {
      src: "/assets/GalleryImages/admin-block.jpeg",
      alt: "RGPV Central Administrative Block",
      title: "RGPV Central Administrative Block",
      description: "Central administrative building of RGPV university campus.",
    },
    {
      src: "/assets/GalleryImages/ai-odyssey.jpeg",
      alt: "GDG AI Odyssey Student Organizers",
      title: "GDG AI Odyssey Student Organizers",
      description: "Google Developer Groups student team on stage.",
    },
    {
      src: "/assets/GalleryImages/alumni-meet.jpeg",
      alt: "Alumni Interaction & Panel Talk",
      title: "Alumni Interaction & Panel Talk",
      description: "Alumnus shares industry experience with auditorium audience.",
    },
    {
      src: "/assets/GalleryImages/aws-cloud.jpeg",
      alt: "AWS Cloud & DevOps Workshop Slide",
      title: "AWS Cloud & DevOps Workshop Slide",
      description: "Workshop slide introducing cloud computing and DevOps.",
    },
    {
      src: "/assets/GalleryImages/aws-static-hosting.jpeg",
      alt: "AWS S3 Static Web Hosting Slide",
      title: "AWS S3 Static Web Hosting Slide",
      description: "Workshop slide explaining website hosting on AWS.",
    },
    {
      src: "/assets/GalleryImages/conference-2.jpeg",
      alt: "Auditorium Panel Q&A Session",
      title: "Auditorium Panel Q&A Session",
      description: "Guest panel answers questions during auditorium session.",
    },
    {
      src: "/assets/GalleryImages/conference-hall.jpeg",
      alt: "University Conference Hall & Auditorium",
      title: "University Conference Hall & Auditorium",
      description: "Empty conference hall prepared for campus events.",
    },
    {
      src: "/assets/GalleryImages/eklavya.jpeg",
      alt: "IEEE RGPV Eklavya Event Team",
      title: "IEEE RGPV Eklavya Event Team",
      description: "IEEE student team celebrates flagship Eklavya event.",
    },
    {
      src: "/assets/GalleryImages/events-of-clubs.png",
      alt: "IEEE RGPV Student Chapter Members",
      title: "IEEE RGPV Student Chapter Members",
      description: "IEEE student chapter members pose on stage.",
    },
    {
      src: "/assets/GalleryImages/Fibohack.jpeg",
      alt: "Fibohack Coding Hackathon Team",
      title: "Fibohack Coding Hackathon Team",
      description: "Organizers hold letters during Fibohack coding event.",
    },
    {
      src: "/assets/GalleryImages/IEEE-day.jpeg",
      alt: "IEEE Day Annual Celebration",
      title: "IEEE Day Annual Celebration",
      description: "Students celebrate annual IEEE Day in traditional attire.",
    },
    {
      src: "/assets/GalleryImages/krc-2.jpeg",
      alt: "Knowledge Resource Center (KRC) Lab",
      title: "Knowledge Resource Center (KRC) Lab",
      description: "Students working on laptops inside resource center.",
    },
    {
      src: "/assets/GalleryImages/krc.jpeg",
      alt: "Knowledge Resource Center Main Hall",
      title: "Knowledge Resource Center Main Hall",
      description: "Modern computer laboratory hall with desktop workstations.",
    },
    {
      src: "/assets/GalleryImages/la-casa.jpeg",
      alt: "La Casa De Discussion Certificate Ceremony",
      title: "La Casa De Discussion Certificate Ceremony",
      description: "Students hold certificates after interactive discussion competition.",
    },
    {
      src: "/assets/GalleryImages/Rangotsav.jpeg",
      alt: "Rangotsav Holi Campus Celebration",
      title: "Rangotsav Holi Campus Celebration",
      description: "Students celebrate colorful Holi festival on campus lawns.",
    },
    {
      src: "/assets/GalleryImages/sih-23.jpeg",
      alt: "Smart India Hackathon 2023 Internal Round",
      title: "Smart India Hackathon 2023 Internal Round",
      description: "Student teams gathered for internal hackathon evaluation.",
    },
    {
      src: "/assets/GalleryImages/sih-25.jpeg",
      alt: "Smart India Hackathon 2025 Amphitheater Meet",
      title: "Smart India Hackathon 2025 Amphitheater Meet",
      description: "Student participants gather on outdoor campus steps.",
    },
    {
      src: "/assets/GalleryImages/speak-off.jpeg",
      alt: "Speak Off Oratory & Debate Competition",
      title: "Speak Off Oratory & Debate Competition",
      description: "Students holding debate posters during Speak Off event.",
    },
    {
      src: "/assets/GalleryImages/vichar-sangam-1.jpeg",
      alt: "Vichar Sangam Dignitaries on Stage",
      title: "Vichar Sangam Dignitaries on Stage",
      description: "Distinguished guests seated on stage during symposium.",
    },
    {
      src: "/assets/GalleryImages/vichar-sangam-2.jpeg",
      alt: "Vichar Sangam Central Atrium Forum",
      title: "Vichar Sangam Central Atrium Forum",
      description: "Students participate in group discussions inside atrium.",
    },
  ];

  return (
    <section
      ref={sectionRef}
      id="gallery"
      className="section-container overflow-hidden bg-gray-50 py-12"
    >
      <div className="relative container mx-auto px-4">
        {/* Section Header */}
        <div className="mb-8 fade-up text-center" data-tour="gallery-intro">
          <h2 className="
            mb-4 text-3xl font-bold text-primary
            md:text-4xl
          ">
            Gallery
          </h2>
          <p className="mx-auto max-w-2xl text-gray-600">
            Explore life at SoIT through our collection of campus images.
          </p>
          <div className="mx-auto mt-4 h-1 w-20 bg-accent"></div>
        </div>

        {/* Responsive Mode Toggle Switch */}
        <div
          className="
            z-30 mb-4 flex justify-center
            md:absolute md:top-0 md:right-8 md:mb-0 md:justify-end
          "
          data-tour="gallery-mode-toggle"
        >
          <div className="
            flex rounded-xl border border-gray-200 bg-white p-1 shadow-md
          ">
            {(["dome", "stack", "scroll", "bento", "journal"] as ViewMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                aria-label={`Switch to ${m} view`}
                title={`Switch to ${m} view`}
                className={`
                  rounded-lg p-2 transition-all duration-200
                  md:p-2.5
                  ${
                      mode === m
                        ? "scale-100 bg-blue-600 text-white shadow-sm"
                        : `
                          text-gray-400
                          hover:bg-gray-100 hover:text-gray-600
                        `
                    }
                `}
              >
                {m === "dome" && Icons.Dome}
                {m === "stack" && Icons.Stack}
                {m === "scroll" && Icons.Scroll}
                {m === "bento" && Icons.Bento}
                {m === "journal" && Icons.Journal}
              </button>
            ))}
          </div>
        </div>

        {/* Gallery Container */}
        <div
          className="
            relative h-150 w-full fade-up overflow-hidden rounded-xl border
            border-gray-200 bg-gray-100 shadow-inner
            md:h-175
          "
          data-tour="gallery-stage"
        >
          <AnimatePresence mode="wait">
            {mode === "dome" && (
              <motion.div
                key="dome"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="size-full"
              >
                <DomeGallery
                  images={facultyImages}
                  overlayBlurColor="#f3f4f6" // matches bg-gray-100
                  fit={0.65}
                  grayscale={false}
                  imageBorderRadius="8px"
                  openedImageWidth="800px"
                  autoRotateSpeed={0.08}
                  autoRotateDelay={1500}
                />
              </motion.div>
            )}

            {mode === "stack" && (
              <motion.div
                key="stack"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
                className="size-full"
              >
                <StackGallery
                  images={facultyImages}
                  autoplay={true}
                  pauseOnHover={true}
                />
              </motion.div>
            )}

            {mode === "scroll" && (
              <motion.div
                key="scroll"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="size-full"
              >
                <InfiniteScrollGallery images={facultyImages} />
              </motion.div>
            )}

            {mode === "bento" && (
              <motion.div
                key="bento"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="size-full"
              >
                <BentoGallery images={facultyImages} />
              </motion.div>
            )}

            {mode === "journal" && (
              <motion.div
                key="journal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="size-full"
              >
                <JournalGallery images={facultyImages} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}


