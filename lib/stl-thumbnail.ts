"use client";

import JSZip from "jszip";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { analyze3dModelFile, type ParsedMeshStats } from "@/lib/print-3d";

const MODEL_EXTS = new Set(["stl", "obj", "3mf", "amf", "step", "stp"]);

export interface Extracted3dPart {
  name: string;
  ext: string;
  size: number;
  mesh: ParsedMeshStats | null;
  thumbnailDataUrl: string | null;
  fromZipName?: string;
}

/**
 * Renders a single crisp static isometric CAD thumbnail (160x160 PNG data URL)
 * for an STL or OBJ file without keeping any live WebGL context open.
 */
export async function renderStatic3dThumbnail(
  file: File,
  colorHex = "#94A3B8",
): Promise<string | null> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ext !== "stl" && ext !== "obj") return null;

  let renderer: THREE.WebGLRenderer | null = null;
  try {
    const size = 160;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#141332");

    const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 1000);

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(size, size);
    renderer.setPixelRatio(1);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e1b4b, 1.2);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xa99bff, 0.8);
    rim.position.set(-4, 2, -4);
    scene.add(rim);

    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness: 0.42,
      metalness: 0.08,
    });

    let obj: THREE.Object3D;
    if (ext === "stl") {
      const buffer = await file.arrayBuffer();
      const loader = new STLLoader();
      const geometry = loader.parse(buffer);
      geometry.computeVertexNormals();
      geometry.rotateX(-Math.PI / 2);
      obj = new THREE.Mesh(geometry, material);
    } else {
      const text = await file.text();
      const loader = new OBJLoader();
      const group = loader.parse(text);
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.material = material;
          m.geometry.computeVertexNormals();
        }
      });
      obj = group;
    }

    const box = new THREE.Box3().setFromObject(obj);
    const dims = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(dims);
    box.getCenter(center);

    const maxDim = Math.max(dims.x, dims.y, dims.z) || 1;
    const scale = 1.65 / maxDim;
    obj.scale.setScalar(scale);
    obj.position.set(
      -center.x * scale,
      -center.y * scale,
      -center.z * scale,
    );
    scene.add(obj);

    camera.position.set(1.9, 1.55, 2.05);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);

    const dataUrl = renderer.domElement.toDataURL("image/png");

    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).geometry?.dispose();
      }
    });
    material.dispose();
    renderer.dispose();
    return dataUrl;
  } catch {
    renderer?.dispose();
    return null;
  }
}

/**
 * Accepts a single File (which may be a .zip containing multiple 3D models or a single .stl/.obj/.step/.3mf).
 * Returns an array of extracted parts with dimensions, volume, and static isometric thumbnails.
 */
export async function extractPartsFrom3dFile(
  file: File,
): Promise<Extracted3dPart[]> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "zip") {
    try {
      const zip = await JSZip.loadAsync(file);
      const parts: Extracted3dPart[] = [];
      const entries = Object.values(zip.files).filter((entry) => {
        if (entry.dir) return false;
        const cleanPath = entry.name.replace(/\\/g, "/");
        if (cleanPath.includes("__MACOSX/") || cleanPath.startsWith(".")) {
          return false;
        }
        const baseName = cleanPath.split("/").pop() || "";
        if (baseName.startsWith(".")) return false;
        const entryExt = baseName.split(".").pop()?.toLowerCase() ?? "";
        return MODEL_EXTS.has(entryExt);
      });

      // Limit to 25 parts per ZIP for fast client performance
      for (const entry of entries.slice(0, 25)) {
        const baseName = entry.name.replace(/\\/g, "/").split("/").pop() || entry.name;
        const entryExt = baseName.split(".").pop()?.toLowerCase() ?? "";
        const blob = await entry.async("blob");
        const innerFile = new File([blob], baseName);
        const mesh = await analyze3dModelFile(innerFile);
        const thumbnailDataUrl = await renderStatic3dThumbnail(innerFile);
        parts.push({
          name: baseName,
          ext: entryExt,
          size: innerFile.size,
          mesh,
          thumbnailDataUrl,
          fromZipName: file.name,
        });
      }

      if (parts.length > 0) {
        return parts;
      }
    } catch {
      // Fallback to listing the ZIP itself
    }

    return [
      {
        name: file.name,
        ext: "zip",
        size: file.size,
        mesh: null,
        thumbnailDataUrl: null,
      },
    ];
  }

  const mesh = await analyze3dModelFile(file);
  const thumbnailDataUrl = await renderStatic3dThumbnail(file);
  return [
    {
      name: file.name,
      ext,
      size: file.size,
      mesh,
      thumbnailDataUrl,
    },
  ];
}
