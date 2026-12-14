"use client";

import { useEffect, useState } from "react";

export type DeviceCategory = "mobile" | "tablet" | "desktop";

export interface DeviceInfo {
  device: DeviceCategory;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isTouch: boolean;
  mounted: boolean;
}

const SSR_DEFAULT: DeviceInfo = {
  device: "desktop",
  isMobile: false,
  isTablet: false,
  isDesktop: true,
  isTouch: false,
  mounted: false,
};

function detectDevice(): DeviceInfo {
  if (typeof window === "undefined") return SSR_DEFAULT;

  const width = window.innerWidth;
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const hasTouch = coarsePointer || navigator.maxTouchPoints > 0;
  const mobileUA =
    /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );

  let device: DeviceCategory = "desktop";
  if (width < 768 || (mobileUA && width < 820 && coarsePointer)) {
    device = "mobile";
  } else if (width < 1024) {
    device = "tablet";
  }

  return {
    device,
    isMobile: device === "mobile",
    isTablet: device === "tablet",
    isDesktop: device === "desktop",
    isTouch: hasTouch,
    mounted: true,
  };
}

export function useDeviceType(): DeviceInfo {
  const [info, setInfo] = useState<DeviceInfo>(SSR_DEFAULT);

  useEffect(() => {
    const update = () => setInfo(detectDevice());
    update();

    const mobileMq = window.matchMedia("(max-width: 767px)");
    const tabletMq = window.matchMedia("(max-width: 1023px)");
    const pointerMq = window.matchMedia("(pointer: coarse)");

    mobileMq.addEventListener("change", update);
    tabletMq.addEventListener("change", update);
    pointerMq.addEventListener("change", update);
    window.addEventListener("resize", update, { passive: true });

    return () => {
      mobileMq.removeEventListener("change", update);
      tabletMq.removeEventListener("change", update);
      pointerMq.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return info;
}
