import { Suspense, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF } from '@react-three/drei';
import { RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

interface ShoeModelProps {
  url: string;
  tintHex: string;
}

function ShoeModel({ url, tintHex }: ShoeModelProps) {
  const { scene } = useGLTF(url);

  const normalized = useMemo(() => {
    const copy = scene.clone(true);

    copy.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mat.color = new THREE.Color(tintHex);
          mat.needsUpdate = true;
          mesh.material = mat;
        }
      }
    });

    const box = new THREE.Box3().setFromObject(copy);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.2 / maxDim;

    copy.scale.setScalar(scale);
    copy.position.set(
      -center.x * scale,
      -box.min.y * scale,
      -center.z * scale,
    );

    return copy;
  }, [scene, tintHex]);

  return <primitive object={normalized} />;
}

interface ShoeCanvasProps {
  modelUrl: string;
  tintHex: string;
  productName: string;
}

export default function ShoeCanvas({ modelUrl, tintHex, productName }: ShoeCanvasProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  return (
    <>
      <Canvas shadows camera={{ position: [2.0, 1.0, 2.2], fov: 38 }}>
        <hemisphereLight args={['#ffffff', '#d4d4d4', 1.1]} />
        <directionalLight position={[4, 6, 4]} intensity={1.8} castShadow />
        <directionalLight position={[-4, 3, -3]} intensity={0.9} />
        <directionalLight position={[0, 2, -5]} intensity={0.6} />
        <Suspense fallback={null}>
          <ShoeModel url={modelUrl} tintHex={tintHex} />
          <ContactShadows position={[0, 0.001, 0]} opacity={0.35} scale={5} blur={2.2} far={2} />
        </Suspense>
        <OrbitControls
          ref={controlsRef}
          target={[0, 0.4, 0]}
          enablePan={false}
          minDistance={1.8}
          maxDistance={4.5}
        />
      </Canvas>

      <button
        type="button"
        onClick={() => controlsRef.current?.reset()}
        aria-label="Reset camera view"
        className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-white/90 px-3 py-1.5 text-xs font-medium text-[var(--color-ink-strong)] shadow-sm hover:bg-white"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset
      </button>

      <span className="pointer-events-none absolute bottom-3 left-4 text-xs uppercase tracking-wider text-[var(--color-muted)]">
        Drag to spin · {productName}
      </span>
    </>
  );
}
