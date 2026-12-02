import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, Stars } from '@react-three/drei';
import * as THREE from 'three';

const GLOBE_RADIUS = 2.18;

// Detailed India polygon for crisp coastline & border framing
const INDIA_OUTLINE = [
  [35.5, 74.5], [34.5, 77.8], [32.7, 78.8], [31.0, 79.0], [29.5, 80.5],
  [27.8, 84.5], [27.2, 88.2], [28.2, 92.0], [29.0, 96.0], [26.8, 95.5],
  [24.5, 94.0], [22.5, 92.8], [22.0, 89.0], [21.5, 87.2], [19.5, 85.2],
  [16.8, 82.3], [14.0, 80.2], [10.5, 79.8], [8.1, 77.5], [9.8, 76.2],
  [12.8, 74.8], [15.5, 73.7], [18.9, 72.8], [21.5, 72.5], [20.8, 70.4],
  [22.8, 68.8], [24.2, 70.8], [26.8, 70.0], [29.8, 73.8], [32.5, 74.5],
  [34.5, 73.8], [35.5, 74.5]
];

const SRI_LANKA = [
  [9.8, 80.2], [8.6, 81.2], [7.2, 81.8], [6.0, 80.6], [7.0, 79.8], [9.0, 79.9], [9.8, 80.2]
];

const CONTINENTS = [
  // Eurasia & Middle East & SE Asia
  [[36,-9],[44,-9],[51,2],[55,8],[60,5],[70,25],[71,60],[73,105],[68,140],[66,172],[60,165],[52,140],[40,128],[35,129],[30,121],[22,114],[16,108],[10,104],[2,103],[8,98],[16,96],[22,90],[21,87],[14,80],[8,77],[15,74],[22,69],[25,62],[26,56],[29,48],[20,58],[13,45],[28,34],[32,35],[36,36],[37,27],[41,29],[40,20],[44,13],[43,5],[36,-5]],
  // Africa
  [[35,-6],[37,10],[32,32],[15,41],[11,51],[2,45],[-10,40],[-26,33],[-34,20],[-22,14],[-6,12],[4,9],[5,-7],[14,-17],[28,-13]],
  // Australia
  [[-12,131],[-12,136],[-15,141],[-11,142],[-20,149],[-28,153],[-38,148],[-35,137],[-32,126],[-34,115],[-22,114],[-15,124]],
  // North America
  [[70,-162],[71,-155],[69,-130],[62,-94],[55,-78],[60,-65],[47,-53],[43,-70],[35,-76],[25,-80],[29,-89],[26,-97],[18,-95],[15,-84],[8,-78],[14,-92],[23,-106],[32,-117],[40,-124],[49,-125],[58,-137],[61,-152]],
  // South America
  [[11,-75],[10,-62],[4,-51],[-5,-35],[-15,-39],[-23,-42],[-35,-53],[-48,-66],[-55,-68],[-42,-74],[-20,-70],[-5,-81],[5,-77]],
  // Greenland
  [[78,-70],[82,-30],[75,-18],[65,-38],[60,-44],[68,-53]]
];

export function latLngToVector3(lat, lng, radius = GLOBE_RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

const STATUS_COLORS = {
  normal: '#10b981',
  warning: '#f59e0b',
  fault: '#ef4444',
  healed: '#06b6d4',
  offline: '#64748b'
};

function createEarthTextures(isLight) {
  const width = 2048;
  const height = 1024;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const toXY = (lat, lng) => [((lng + 180) / 360) * width, ((90 - lat) / 180) * height];

  // Deep ocean bathymetry gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isLight) {
    oceanGrad.addColorStop(0, '#cfe9f7');
    oceanGrad.addColorStop(0.2, '#0b6ea8');
    oceanGrad.addColorStop(0.5, '#075985');
    oceanGrad.addColorStop(0.8, '#0b6ea8');
    oceanGrad.addColorStop(1, '#cfe9f7');
  } else {
    oceanGrad.addColorStop(0, '#0f3f60');
    oceanGrad.addColorStop(0.25, '#062038');
    oceanGrad.addColorStop(0.5, '#072a47');
    oceanGrad.addColorStop(0.75, '#062038');
    oceanGrad.addColorStop(1, '#0f3f60');
  }
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Crisp latitude / longitude graticule lines (15° spacing)
  ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.16)' : 'rgba(110,231,183,0.11)';
  ctx.lineWidth = 1.1;
  for (let lng = -165; lng <= 165; lng += 15) {
    const [x] = toXY(0, lng);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const [, y] = toXY(lat, 0);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const drawPoly = (poly, fill, stroke, lineW = 1.8) => {
    ctx.beginPath();
    poly.forEach(([lat, lng], idx) => {
      const [x, y] = toXY(lat, lng);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW;
      ctx.stroke();
    }
  };

  // World Continents with crisp coastline outline
  const landFill = isLight ? '#52b788' : '#1b5e3b';
  const landStroke = isLight ? '#1b4332' : '#4ade80';
  for (const poly of CONTINENTS) {
    drawPoly(poly, landFill, landStroke, 1.8);
  }

  // Sri Lanka
  drawPoly(SRI_LANKA, isLight ? '#40916c' : '#22c55e', isLight ? '#d8f3dc' : '#86efac', 2.0);

  // Highlight India with elevated verdant fill & razor-sharp border
  drawPoly(
    INDIA_OUTLINE,
    isLight ? '#2d9d5b' : '#15803d',
    isLight ? '#ecfdf5' : '#6ee7b7',
    3.6
  );

  // Subtle Himalayan mountain ridge & Thar tint inside India
  const [hx, hy] = toXY(32.5, 77.5);
  const hGrad = ctx.createRadialGradient(hx, hy, 4, hx, hy, 45);
  hGrad.addColorStop(0, 'rgba(248, 250, 252, 0.55)');
  hGrad.addColorStop(1, 'rgba(248, 250, 252, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(hx - 50, hy - 30, 100, 60);

  // Polar ice caps
  ctx.fillStyle = isLight ? 'rgba(248, 250, 252, 0.82)' : 'rgba(226, 232, 240, 0.38)';
  ctx.fillRect(0, 0, width, 44);
  ctx.fillRect(0, height - 48, width, 48);

  const surfaceTex = new THREE.CanvasTexture(canvas);
  surfaceTex.colorSpace = THREE.SRGBColorSpace;
  surfaceTex.anisotropy = 8;

  // Cloud Swirl Texture
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 512;
  cCanvas.height = 256;
  const cCtx = cCanvas.getContext('2d');
  cCtx.clearRect(0, 0, 512, 256);
  for (let i = 0; i < 55; i++) {
    const cx = (Math.sin(i * 12.7) * 0.5 + 0.5) * 512;
    const cy = (Math.cos(i * 7.3) * 0.4 + 0.5) * 256;
    const rx = 18 + (i % 5) * 12;
    const ry = 5 + (i % 3) * 4;
    const grad = cCtx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    grad.addColorStop(0, 'rgba(255,255,255,0.34)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.ellipse(cx, cy, rx, ry, (i % 6) * 0.2, 0, Math.PI * 2);
    cCtx.fill();
  }
  const cloudTex = new THREE.CanvasTexture(cCanvas);

  return { surfaceTex, cloudTex };
}

function AtmosphereGlow({ isLight }) {
  const shaderMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(isLight ? '#10b981' : '#34d399') }
        },
        vertexShader: `
          varying vec3 vNormal;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec3 vNormal;
          uniform vec3 uColor;
          void main() {
            float intensity = pow(0.64 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
            gl_FragColor = vec4(uColor, 1.0) * intensity * 0.95;
          }
        `
      }),
    [isLight]
  );

  return (
    <mesh material={shaderMat}>
      <sphereGeometry args={[GLOBE_RADIUS * 1.12, 48, 48]} />
    </mesh>
  );
}

/**
 * Crisp 3D India Coastline & Border Outline + Equatorial Orbital Framing Ring
 */
function GlobeFraming({ isLight }) {
  const indiaGeom = useMemo(() => {
    const pts = INDIA_OUTLINE.map(([lat, lng]) => latLngToVector3(lat, lng, GLOBE_RADIUS + 0.014));
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);

  return (
    <group>
      <line geometry={indiaGeom}>
        <lineBasicMaterial color={isLight ? '#ecfdf5' : '#a7f3d0'} transparent opacity={0.98} />
      </line>

      {/* Outer Equatorial Orbital Framing Ring */}
      <mesh rotation={[Math.PI / 2 - 0.18, 0.12, 0]}>
        <torusGeometry args={[GLOBE_RADIUS * 1.24, 0.0055, 12, 96]} />
        <meshBasicMaterial
          color={isLight ? '#15803d' : '#34d399'}
          transparent
          opacity={isLight ? 0.28 : 0.35}
        />
      </mesh>
    </group>
  );
}

function ShockwaveRing({ lat, lng, color }) {
  const ringRef = useRef();
  const [scale, setScale] = useState(0.5);
  const pos = useMemo(() => latLngToVector3(lat, lng, GLOBE_RADIUS + 0.028), [lat, lng]);
  const normal = useMemo(() => pos.clone().normalize(), [pos]);
  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    return q;
  }, [normal]);

  useFrame((_, delta) => {
    setScale((prev) => (prev > 3.1 ? 0.45 : prev + delta * 1.55));
    if (ringRef.current) {
      ringRef.current.material.opacity = Math.max(0, 1 - scale / 3.2);
    }
  });

  return (
    <mesh ref={ringRef} position={pos} quaternion={quat} scale={[scale, scale, 1]}>
      <ringGeometry args={[0.045, 0.072, 32]} />
      <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
    </mesh>
  );
}

function StationPinPoint({ station, isSelected, onSelect, showLabel }) {
  const [hovered, setHovered] = useState(false);
  const pinGroupRef = useRef();

  const surfacePos = useMemo(
    () => latLngToVector3(station.lat, station.lng, GLOBE_RADIUS + 0.008),
    [station.lat, station.lng]
  );
  const normal = useMemo(() => surfacePos.clone().normalize(), [surfacePos]);
  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    return q;
  }, [normal]);

  const color = STATUS_COLORS[station.status] || STATUS_COLORS.normal;
  const statusEmoji =
    station.status === 'fault'
      ? '⚡'
      : station.status === 'warning'
      ? '🌦️'
      : station.status === 'healed'
      ? '🌿'
      : '☁️';

  useFrame(({ clock }) => {
    if (!pinGroupRef.current) return;
    const t = clock.getElapsedTime();
    const baseScale = isSelected ? 1.45 : hovered ? 1.3 : 1.0;
    const pulse =
      station.status === 'fault'
        ? 1 + Math.sin(t * 5) * 0.18
        : station.status === 'warning'
        ? 1 + Math.sin(t * 3) * 0.1
        : 1;
    pinGroupRef.current.scale.setScalar(baseScale * pulse);
  });

  return (
    <group position={surfacePos} quaternion={quat}>
      <group
        ref={pinGroupRef}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.(station.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
          <ringGeometry args={[0.012, 0.025, 20]} />
          <meshBasicMaterial color={color} transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>

        <mesh position={[0, 0.045, 0]}>
          <cylinderGeometry args={[0.004, 0.0025, 0.09, 8]} />
          <meshStandardMaterial color="#f1f5f9" metalness={0.8} roughness={0.2} />
        </mesh>

        <mesh position={[0, 0.088, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.022, 0.036, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
        </mesh>

        <mesh position={[0, 0.112, 0]}>
          <sphereGeometry args={[0.026, 16, 16]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={station.status === 'fault' ? 0.85 : 0.38}
            roughness={0.25}
          />
        </mesh>
      </group>

      {(hovered || isSelected || station.status === 'fault' || showLabel) && (
        <Html position={[0, 0.16, 0]} distanceFactor={5.6} style={{ pointerEvents: 'none' }}>
          <div className="px-2.5 py-1 rounded-lg glass-panel text-[10px] font-mono whitespace-nowrap shadow-md -translate-y-2 border border-emerald-600/30">
            <div className="flex items-center gap-1.5">
              <span>{statusEmoji}</span>
              <span className="font-bold text-emerald-950 dark:text-white">
                {station.name.replace(' AWS', '')}
              </span>
              {station.last_reading?.temperature_c != null && (
                <span className="text-emerald-700 dark:text-cyan-300 font-semibold">
                  {station.last_reading.temperature_c.toFixed(1)}°C
                </span>
              )}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

function CameraController({ mode, flyToStation, stations, controlsRef }) {
  const { camera } = useThree();
  const targetVec = useMemo(() => {
    if (flyToStation) {
      const s = stations.find((st) => st.id === flyToStation);
      if (s) return latLngToVector3(s.lat, s.lng, mode === 'hero' ? 4.9 : 4.25);
    }
    return latLngToVector3(22.5, 79.0, mode === 'hero' ? 5.15 : 4.65);
  }, [flyToStation, stations, mode]);

  useFrame(() => {
    if (mode === 'command') {
      camera.position.lerp(targetVec, 0.045);
      camera.lookAt(0, 0, 0);
      if (controlsRef.current) controlsRef.current.update();
    }
  });

  return null;
}

function GlobeContent({
  mode,
  stations,
  selectedStationId,
  onSelectStation,
  shockwaves,
  flyToStationId,
  theme
}) {
  const isLight = theme === 'light';
  const floatGroupRef = useRef();
  const cloudsRef = useRef();
  const controlsRef = useRef();

  const { surfaceTex, cloudTex } = useMemo(() => createEarthTextures(isLight), [isLight]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (floatGroupRef.current) {
      // Gentle slow planetary bob & slow rotation so India stays clearly visible
      floatGroupRef.current.position.y = Math.sin(t * 0.7) * 0.045;
      if (mode === 'hero') {
        floatGroupRef.current.rotation.y += delta * 0.018;
      }
    }
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y += delta * 0.012;
    }
  });

  return (
    <>
      <ambientLight intensity={isLight ? 1.0 : 0.72} color="#ecfdf5" />
      <directionalLight position={[6, 5, 5]} intensity={isLight ? 1.45 : 1.3} color="#ffffff" />
      <pointLight position={[-5, -3, -4]} intensity={0.55} color="#10b981" />

      {!isLight && (
        <Stars radius={45} depth={30} count={1100} factor={2.6} saturation={0.15} fade speed={0.35} />
      )}

      <group ref={floatGroupRef}>
        <mesh>
          <sphereGeometry args={[GLOBE_RADIUS, 64, 64]} />
          <meshPhongMaterial
            map={surfaceTex}
            specular={isLight ? '#38bdf8' : '#0284c7'}
            shininess={18}
          />
        </mesh>

        <mesh ref={cloudsRef}>
          <sphereGeometry args={[GLOBE_RADIUS + 0.022, 48, 48]} />
          <meshStandardMaterial
            map={cloudTex}
            transparent
            opacity={isLight ? 0.55 : 0.38}
            depthWrite={false}
          />
        </mesh>

        <AtmosphereGlow isLight={isLight} />
        <GlobeFraming isLight={isLight} />

        {stations.map((station) => (
          <StationPinPoint
            key={station.id}
            station={station}
            isSelected={station.id === selectedStationId}
            onSelect={onSelectStation}
            showLabel={station.id === 'aws-ludhiana' && mode === 'command'}
          />
        ))}

        {shockwaves.map((wave) => (
          <ShockwaveRing
            key={wave.id}
            lat={wave.lat}
            lng={wave.lng}
            color={wave.color}
          />
        ))}
      </group>

      {mode === 'command' && (
        <>
          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            minDistance={3.1}
            maxDistance={8.0}
            rotateSpeed={0.55}
            zoomSpeed={0.75}
          />
          <CameraController
            mode={mode}
            flyToStation={flyToStationId}
            stations={stations}
            controlsRef={controlsRef}
          />
        </>
      )}

      {mode === 'hero' && (
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          autoRotate={false}
          target={[0, 0, 0]}
        />
      )}
    </>
  );
}

export default function GlobeScene({
  mode = 'command',
  stations = [],
  selectedStationId = null,
  onSelectStation,
  shockwaves = [],
  flyToStationId = null,
  theme = 'light',
  className = 'w-full h-full'
}) {
  const initialCam = useMemo(() => {
    const v = latLngToVector3(22.5, 79.0, mode === 'hero' ? 5.1 : 4.65);
    return [v.x, v.y, v.z];
  }, [mode]);

  return (
    <div className={className}>
      <Canvas camera={{ position: initialCam, fov: 42 }} dpr={[1, 2]} gl={{ alpha: true }}>
        <GlobeContent
          mode={mode}
          stations={stations}
          selectedStationId={selectedStationId}
          onSelectStation={onSelectStation}
          shockwaves={shockwaves}
          flyToStationId={flyToStationId}
          theme={theme}
        />
      </Canvas>
    </div>
  );
}
