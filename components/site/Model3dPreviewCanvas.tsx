"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, RotateCcw } from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import type { Print3dMaterialId } from "@/lib/print-3d";

export function Model3dPreviewCanvas({
  file,
  colorHex,
  colorName,
  materialId,
  dimensionsMm,
}: {
  file: File;
  colorHex: string;
  colorName: string;
  materialId: Print3dMaterialId;
  dimensionsMm?: { x: number; y: number; z: number } | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const materialRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const defaultCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3(2.2, 1.8, 2.2));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);

  // Sync filament color & sheen live without reloading geometry
  useEffect(() => {
    const mat = materialRef.current;
    if (!mat) return;
    const isTransparent = colorName.toLowerCase().includes("trong");
    mat.color.set(colorHex);
    mat.transparent = isTransparent;
    mat.opacity = isTransparent ? 0.52 : 1;
    mat.roughness =
      materialId === "petg"
        ? 0.25
        : materialId === "tpu"
          ? 0.65
          : materialId === "abs"
            ? 0.48
            : 0.38;
    mat.clearcoat = materialId === "petg" ? 0.55 : materialId === "pla" ? 0.2 : 0.05;
    mat.needsUpdate = true;
  }, [colorHex, colorName, materialId]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let animId = 0;

    setLoading(true);
    setLoadError(null);

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 300;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0B0A22");

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.01, 1000);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // 3-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xeef2ff, 0x1e1b4b, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(4, 7, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa99bff, 0.9);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    // Build plate grid (Bambu Lab / Studio style)
    const grid = new THREE.GridHelper(3.4, 16, 0x7c6cff, 0x2a2658);
    grid.position.y = 0;
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.8;
    controls.minDistance = 0.8;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI * 0.49;
    controlsRef.current = controls;

    const isTransparent = colorName.toLowerCase().includes("trong");
    const meshMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(colorHex),
      roughness: 0.38,
      metalness: 0.05,
      clearcoat: 0.2,
      transparent: isTransparent,
      opacity: isTransparent ? 0.52 : 1,
    });
    materialRef.current = meshMaterial;

    let loadedObject: THREE.Object3D | null = null;

    const fitAndAddObject = (obj: THREE.Object3D) => {
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const scale = 1.9 / maxDim;

      obj.scale.setScalar(scale);
      obj.position.set(
        -center.x * scale,
        -box.min.y * scale,
        -center.z * scale,
      );

      scene.add(obj);
      loadedObject = obj;

      const targetY = (size.y * scale) * 0.45;
      controls.target.set(0, targetY, 0);
      const camPos = new THREE.Vector3(2.2, targetY + 1.35, 2.35);
      defaultCamPosRef.current = camPos.clone();
      camera.position.copy(camPos);
      controls.update();
    };

    const loadFile = async () => {
      try {
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        if (ext === "stl") {
          const buffer = await file.arrayBuffer();
          if (cancelled) return;
          const loader = new STLLoader();
          const geometry = loader.parse(buffer);
          geometry.computeVertexNormals();
          // Rotate Z-up STL to Y-up for natural build-plate viewing
          geometry.rotateX(-Math.PI / 2);
          const mesh = new THREE.Mesh(geometry, meshMaterial);
          fitAndAddObject(mesh);
        } else if (ext === "obj") {
          const text = await file.text();
          if (cancelled) return;
          const loader = new OBJLoader();
          const group = loader.parse(text);
          group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const m = child as THREE.Mesh;
              m.material = meshMaterial;
              m.geometry.computeVertexNormals();
            }
          });
          fitAndAddObject(group);
        } else {
          setLoadError("Định dạng này không hỗ trợ xem trước 3D trực tiếp.");
        }
      } catch {
        if (!cancelled) {
          setLoadError("Không thể dựng hình 3D xem trước cho tệp này.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadFile();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const animate = () => {
      if (cancelled) return;
      animId = window.requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      if (loadedObject) {
        loadedObject.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            (child as THREE.Mesh).geometry?.dispose();
          }
        });
      }
      meshMaterial.dispose();
      renderer.dispose();
      materialRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.copy(defaultCamPosRef.current);
      controlsRef.current.update();
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--brand-a4)]/35 bg-[#0B0A22]">
      <div
        ref={containerRef}
        className="h-[260px] w-full cursor-grab active:cursor-grabbing sm:h-[320px]"
      />

      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0B0A22]/85 text-xs font-semibold text-white">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--brand-a4)]" />
          <span>Đang dựng mô hình 3D xoay 360°...</span>
        </div>
      )}

      {loadError && !loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0B0A22]/90 p-4 text-center text-xs text-[var(--brand-mu)]">
          {loadError}
        </div>
      )}

      {/* Top-left hint & dimensions */}
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md">
          Kéo để xoay 360° · Cuộn để phóng to
        </span>
        {dimensionsMm && (
          <span className="rounded-full border border-[var(--brand-a4)]/35 bg-black/55 px-2.5 py-1 font-mono text-[10px] font-bold text-[var(--brand-a4)] backdrop-blur-md">
            {dimensionsMm.x}×{dimensionsMm.y}×{dimensionsMm.z} mm
          </span>
        )}
      </div>

      {/* Bottom-left color indicator */}
      <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md">
        <span
          className="h-2.5 w-2.5 rounded-full border border-white/40"
          style={{ backgroundColor: colorHex }}
        />
        <span>
          Màu xem trước: {colorName} ({materialId.toUpperCase()})
        </span>
      </div>

      {/* Bottom-right viewer controls */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          title={autoRotate ? "Tạm dừng tự xoay" : "Bật tự xoay"}
          className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/15 bg-black/60 px-2.5 text-[11px] font-bold text-white backdrop-blur-md hover:bg-white/15"
        >
          {autoRotate ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">
            {autoRotate ? "Dừng xoay" : "Tự xoay"}
          </span>
        </button>
        <button
          type="button"
          onClick={handleResetCamera}
          title="Đặt lại góc nhìn"
          className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-black/60 text-white backdrop-blur-md hover:bg-white/15"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
