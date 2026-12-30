import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/**
 * Procedural 3D Growing Tree powered by Three.js (zero React 19 R3F peer mismatch).
 * Growth smoothly reflects the user's real reading plan progress (0 -> 100%).
 */
export function GrowingTree3D({ progressPct, isDark }: { progressPct: number; isDark: boolean }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(progressPct);
  progressRef.current = progressPct;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 400;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 3.8, 10.5);
    camera.lookAt(0, 2.3, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Warm sanctuary lighting
    const hemi = new THREE.HemisphereLight(isDark ? 0xd9cbb5 : 0xfff7e6, isDark ? 0x26231e : 0xb8a88d, isDark ? 0.95 : 1.15);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(isDark ? 0xffdfb0 : 0xfff0d1, isDark ? 1.3 : 1.65);
    sun.position.set(6, 10, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const rim = new THREE.DirectionalLight(0x88b5a6, 0.45);
    rim.position.set(-6, 5, -5);
    scene.add(rim);

    // Subtle earthen terrace ground mound
    const groundGeo = new THREE.CylinderGeometry(4.6, 5.1, 0.35, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x2a2620 : 0xe4dccb,
      roughness: 0.96,
      metalness: 0.0
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.18;
    ground.receiveShadow = true;
    scene.add(ground);

    // Soft mossy top ring
    const mossGeo = new THREE.CylinderGeometry(3.3, 3.6, 0.06, 48);
    const mossMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x2f4338 : 0x7b987d,
      roughness: 1.0
    });
    const moss = new THREE.Mesh(mossGeo, mossMat);
    moss.position.y = 0.01;
    moss.receiveShadow = true;
    scene.add(moss);

    // Tree Root Group (rotatable by pointer drag + gentle breathing sway)
    const treeGroup = new THREE.Group();
    scene.add(treeGroup);

    const barkMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x6b523e : 0x5d4431,
      roughness: 0.92
    });

    const branchEntries: Array<{ mesh: THREE.Mesh; threshold: number; targetScale: number }> = [];
    const leafPositions: Array<{ pos: THREE.Vector3; threshold: number; scale: number; isBlossom: boolean }> = [];

    // Seeded pseudo-random for stable, realistic organic form
    let seed = 7319;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const makeBranch = (
      start: THREE.Vector3,
      dir: THREE.Vector3,
      length: number,
      radiusBottom: number,
      depth: number,
      threshold: number
    ) => {
      const radiusTop = radiusBottom * 0.62;
      const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 8);
      geo.translate(0, length / 2, 0);
      const mesh = new THREE.Mesh(geo, barkMat);
      // Slightly seat child branches inside parent tip so zero joint gap shows at early growth stages
      const normDir = dir.clone().normalize();
      mesh.position.copy(depth < 4 ? start.clone().sub(normDir.clone().multiplyScalar(0.08)) : start);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normDir);
      mesh.castShadow = true;
      treeGroup.add(mesh);
      branchEntries.push({ mesh, threshold, targetScale: 1 });

      const end = start.clone().add(dir.clone().normalize().multiplyScalar(length));

      // Attach leaves strictly AFTER their own parent branch has grown so foliage never floats in mid-air
      if (depth <= 2) {
        const earlyCount = depth === 1 ? 10 : 5;
        for (let i = 0; i < earlyCount; i++) {
          const spread = depth === 2 ? 0.58 : 0.92;
          const offset = new THREE.Vector3(
            (rand() - 0.5) * spread,
            (rand() - 0.15) * (spread * 0.65),
            (rand() - 0.5) * spread
          );
          leafPositions.push({
            pos: end.clone().add(offset),
            threshold: Math.min(0.92, threshold + 0.08 + rand() * 0.12),
            scale: depth === 2 ? 0.22 + rand() * 0.13 : 0.25 + rand() * 0.19,
            isBlossom: depth === 1 && rand() > 0.8
          });
        }
        if (depth <= 1) return;
      }

      const subCount = depth === 4 ? 3 : 2;
      const step = depth === 4 ? 0.06 : depth === 3 ? 0.1 : 0.14;
      for (let i = 0; i < subCount; i++) {
        const yaw = (i / subCount) * Math.PI * 2 + rand() * 0.85;
        const spread = depth === 4 ? 0.44 + rand() * 0.2 : 0.48 + rand() * 0.26;
        const newDir = dir
          .clone()
          .normalize()
          .add(new THREE.Vector3(Math.cos(yaw) * spread, 0.25 + rand() * 0.18, Math.sin(yaw) * spread))
          .normalize();
        makeBranch(end, newDir, length * (0.7 + rand() * 0.1), radiusTop, depth - 1, Math.min(0.75, threshold + step));
      }
    };

    makeBranch(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), 1.95, 0.28, 4, 0.0);

    // Instanced leaves (low draw calls, silky 60fps!)
    const leafGeo = new THREE.IcosahedronGeometry(1, 1);
    const leafMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x5c9e82 : 0x3b7a5d,
      roughness: 0.82
    });
    const blossomMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0xe5b96c : 0xd49650,
      emissive: isDark ? 0x422a08 : 0x3a2408,
      emissiveIntensity: 0.25,
      roughness: 0.65
    });

    const regularLeaves = leafPositions.filter(l => !l.isBlossom);
    const blossoms = leafPositions.filter(l => l.isBlossom);

    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, regularLeaves.length);
    leafMesh.castShadow = true;
    treeGroup.add(leafMesh);

    const blossomMesh = new THREE.InstancedMesh(leafGeo, blossomMat, blossoms.length);
    treeGroup.add(blossomMesh);

    const dummy = new THREE.Object3D();

    // Drag to orbit gently
    let dragging = false;
    let lastX = 0;
    let targetYaw = 0.2;
    let yaw = 0.2;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      targetYaw += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    let rafId = 0;
    let smoothed = Math.max(0.08, progressRef.current / 100);
    const startTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const t = (now - startTime) * 0.001;
      const desired = Math.max(0.08, Math.min(1, progressRef.current / 100));
      smoothed += (desired - smoothed) * 0.06;

      if (!dragging) targetYaw += 0.0018;
      yaw += (targetYaw - yaw) * 0.08;
      treeGroup.rotation.y = yaw;
      treeGroup.rotation.z = Math.sin(t * 0.9) * 0.012;

      for (const b of branchEntries) {
        const local = Math.max(0, Math.min(1, (smoothed - b.threshold) / 0.22));
        const eased = 1 - Math.pow(1 - local, 3);
        const s = Math.max(0.001, eased);
        b.mesh.scale.set(s, s, s);
      }

      for (let i = 0; i < regularLeaves.length; i++) {
        const l = regularLeaves[i];
        const local = Math.max(0, Math.min(1, (smoothed - l.threshold) / 0.16));
        const s = local * l.scale * (0.94 + Math.sin(t * 1.5 + i) * 0.05);
        dummy.position.set(l.pos.x, l.pos.y + Math.sin(t * 1.1 + i) * 0.03, l.pos.z);
        dummy.scale.set(s, s * 0.78, s);
        dummy.updateMatrix();
        leafMesh.setMatrixAt(i, dummy.matrix);
      }
      leafMesh.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < blossoms.length; i++) {
        const l = blossoms[i];
        const local = Math.max(0, Math.min(1, (smoothed - l.threshold - 0.04) / 0.18));
        const s = local * l.scale * 0.52;
        dummy.position.copy(l.pos);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        blossomMesh.setMatrixAt(i, dummy.matrix);
      }
      blossomMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      mossGeo.dispose();
      mossMat.dispose();
      barkMat.dispose();
      leafGeo.dispose();
      leafMat.dispose();
      blossomMat.dispose();
      branchEntries.forEach(b => b.mesh.geometry.dispose());
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isDark]);

  return (
    <div
      ref={mountRef}
      className="w-full h-[360px] sm:h-[430px] cursor-grab active:cursor-grabbing touch-none"
      aria-label="3D growing tree representing your Bible reading plan progress"
    />
  );
}
