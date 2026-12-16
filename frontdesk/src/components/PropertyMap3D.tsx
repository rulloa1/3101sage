import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getBuildingForSuite } from '../lib/folioMath';
import type { BuildingId, Suite, SuiteStatus } from '../types';

// PROPERTY MAP · 3D
// The live suites drawn as the campus: the South Wing (suites 1–16) and North
// Building (17–32) as two-storey blocks facing each other across the pool
// courtyard (odd suites downstairs, even upstairs), and the Garage & Up
// building's floors of OYO #90631 rooms on the east side. Colour follows the
// same four states as the rest of the map; clicking a room selects it in the
// inspector, where status changes recolour it here at once.

export type Map3DFilter = 'all' | 'garage' | 'sage';

const STATUS_HEX: Record<SuiteStatus, string> = {
  occupied: '#2563eb', // blue-600
  clean: '#059669', // emerald-600
  dirty: '#f97316', // orange-500
  cleaning: '#f97316',
  maint: '#64748b', // slate-500 (out of order)
};

const STATUS_LABEL: Record<SuiteStatus, string> = {
  occupied: 'Occupied',
  clean: 'Vacant Clean',
  dirty: 'Vacant Dirty',
  cleaning: 'Cleaning',
  maint: 'Out of Order',
};

const W = 3.2; // room width
const H = 3.2; // storey height
const D = 6; // room depth
const GAP = 0.15;
const STEP = W + GAP;
const GARAGE_FLOORS = 5;
const GARAGE_PER_FLOOR = 10;
const GARAGE_X = 22;

const WING_Z: Record<'north' | 'south', number> = { north: -13, south: 13 };

interface Placed {
  suite: Suite;
  building: BuildingId;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

const isStandardGarageId = (id: number) => id >= 101 && id <= 100 + GARAGE_FLOORS * GARAGE_PER_FLOOR;

// Rooms 101–150 sit in their real slot (floor by tens, 10 per floor). Any other
// garage room (added by hand with another number) is stacked in id order on
// extra floors above, so every room stays on the building.
function garageSlots(garage: Suite[]): Map<number, { floor: number; n: number }> {
  const slots = new Map<number, { floor: number; n: number }>();
  const extra: number[] = [];
  for (const s of garage) {
    if (isStandardGarageId(s.id)) {
      slots.set(s.id, { floor: Math.floor((s.id - 101) / 10) + 1, n: ((s.id - 101) % 10) + 1 });
    } else {
      extra.push(s.id);
    }
  }
  extra
    .sort((a, b) => a - b)
    .forEach((id, i) => {
      slots.set(id, { floor: GARAGE_FLOORS + 1 + Math.floor(i / GARAGE_PER_FLOOR), n: (i % GARAGE_PER_FLOOR) + 1 });
    });
  return slots;
}

export function garageFloorCount(suites: Suite[]): number {
  const extra = suites.filter(s => getBuildingForSuite(s) === 'garage' && !isStandardGarageId(s.id)).length;
  return GARAGE_FLOORS + Math.ceil(extra / GARAGE_PER_FLOOR);
}

function layout(suites: Suite[]): Placed[] {
  const placed: Placed[] = [];
  const sage: Record<'north' | 'south', Suite[]> = { north: [], south: [] };
  const slots = garageSlots(suites.filter(s => getBuildingForSuite(s) === 'garage'));
  for (const s of suites) {
    const b = getBuildingForSuite(s);
    if (b === 'garage') {
      const { floor, n } = slots.get(s.id)!;
      const z = -((GARAGE_PER_FLOOR - 1) * STEP) / 2 + (n - 1) * STEP;
      placed.push({ suite: s, building: b, x: GARAGE_X, y: (floor - 1) * H, z, rotY: -Math.PI / 2 });
    } else {
      sage[b].push(s);
    }
  }
  (['north', 'south'] as const).forEach(b => {
    const cols = [...new Set(sage[b].map(s => Math.ceil(s.id / 2)))].sort((a, c) => a - c);
    const width = cols.length * STEP - GAP;
    sage[b].forEach(s => {
      const col = cols.indexOf(Math.ceil(s.id / 2));
      const floor = s.id % 2 ? 1 : 2;
      placed.push({
        suite: s,
        building: b,
        x: -6 - width / 2 + W / 2 + col * STEP,
        y: (floor - 1) * H,
        z: WING_Z[b],
        // North faces south into the courtyard, South faces north
        rotY: b === 'north' ? 0 : Math.PI,
      });
    });
  });
  return placed;
}

function textTexture(text: string, size = 64, color = '#0b0f14', bg: string | null = null) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = `700 ${size}px Inter, system-ui, sans-serif`;
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(text).width + size * 0.8);
  canvas.height = Math.ceil(size * 1.5);
  ctx.font = font;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, aspect: canvas.width / canvas.height };
}

function labelSprite(text: string, height: number, color: string, bg: string | null = null) {
  const { texture, aspect } = textTexture(text, 64, color, bg);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(height * aspect, height, 1);
  return sprite;
}

const VIEWS: Record<Map3DFilter, { target: [number, number, number]; offset: [number, number, number] }> = {
  all: { target: [4, 3, 0], offset: [-34, 44, 58] },
  sage: { target: [-6, 2, 0], offset: [-26, 36, 44] },
  garage: { target: [GARAGE_X, 7, 0], offset: [-50, 26, 40] },
};

interface Api {
  meshes?: Map<number, THREE.Mesh>;
  groups?: Record<BuildingId, THREE.Group>;
  controls?: OrbitControls;
  marker?: THREE.Mesh;
  suites?: Suite[];
  flyTo?: (key: Map3DFilter) => void;
}

interface Props {
  suites: Suite[];
  filter: Map3DFilter;
  selectedRoomId: number | null;
  onSelectRoom: (suite: Suite) => void;
  /** Called once if this browser can't run WebGL, so the page can fall back. */
  onUnavailable?: () => void;
}

const PropertyMap3D: React.FC<Props> = ({ suites, filter, selectedRoomId, onSelectRoom, onUnavailable }) => {
  const unavailableRef = useRef(onUnavailable);
  unavailableRef.current = onUnavailable;
  const [failed, setFailed] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const api = useRef<Api>({});
  const selectRef = useRef(onSelectRoom);
  selectRef.current = onSelectRoom;
  const [spin, setSpin] = useState(
    () => !(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );

  // Rebuild only when rooms are added or removed; status changes recolour in place.
  const layoutKey = suites.map(s => `${s.id}:${s.wing}:${s.building ?? ''}`).join('|');

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;
    const placed = layout(suites);
    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      // No WebGL (GPU off, old browser): never throw out of the effect, which
      // would take down the whole app and, with 3D saved as the view, loop.
      setFailed(true);
      unavailableRef.current?.();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const el = renderer.domElement;
    el.style.display = 'block';
    el.style.touchAction = 'none';
    mount.appendChild(el);

    const bg = new THREE.Color('#15171C');
    const scene = new THREE.Scene();
    scene.background = bg;
    scene.fog = new THREE.Fog(bg, 140, 300);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 800);
    const controls = new OrbitControls(camera, el);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2.1;
    controls.minDistance = 12;
    controls.maxDistance = 240;
    controls.autoRotateSpeed = 0.5;
    camera.position.set(...VIEWS.all.target).add(new THREE.Vector3(...VIEWS.all.offset));
    controls.target.set(...VIEWS.all.target);

    scene.add(new THREE.HemisphereLight(0xdfe8f5, 0x1a222c, 1.6));
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(-50, 80, 45);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);

    const flat = (color: THREE.ColorRepresentation) =>
      track(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
    const plane = (w: number, d: number, mat: THREE.Material, pos: [number, number, number]) => {
      const mesh = new THREE.Mesh(track(new THREE.PlaneGeometry(w, d)), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(...pos);
      mesh.receiveShadow = true;
      scene.add(mesh);
    };
    plane(500, 500, flat('#1b1e25'), [0, 0, 0]);
    plane(76, 50, flat('#262a33'), [2, 0.02, 0]);
    plane(26, 9, flat('#1f6f8b'), [-6, 0.04, 0]); // pool
    plane(30, 12, flat('#2f343e'), [-6, 0.03, 0]); // pool deck
    plane(500, 10, flat('#0b0d11'), [0, 0.03, 32]);
    const road = labelSprite('SAGE RD', 2, '#8c99a8');
    road.position.set(-44, 1, 32);
    scene.add(road);

    const groups: Record<BuildingId, THREE.Group> = {
      north: new THREE.Group(),
      south: new THREE.Group(),
      garage: new THREE.Group(),
    };
    scene.add(groups.north, groups.south, groups.garage);

    const shellMat = track(new THREE.MeshStandardMaterial({ color: '#3a404c', roughness: 0.7 }));
    const titleOf = (text: string, pos: [number, number, number], group: THREE.Group) => {
      const s = labelSprite(text, 1.4, '#0b0f14', '#e8edf3');
      s.position.set(...pos);
      group.add(s);
    };

    // Sage Rd roofs + titles, sized to the suites actually on the board
    (['north', 'south'] as const).forEach(b => {
      const xs = placed.filter(p => p.building === b).map(p => p.x);
      if (xs.length === 0) return;
      const x0 = Math.min(...xs) - W / 2;
      const x1 = Math.max(...xs) + W / 2;
      const roof = new THREE.Mesh(track(new THREE.BoxGeometry(x1 - x0 + 1, 0.3, D + 1.4)), shellMat);
      roof.position.set((x0 + x1) / 2, 2 * H + 0.15, WING_Z[b]);
      roof.castShadow = true;
      groups[b].add(roof);
      titleOf(b === 'north' ? 'North Building · 17–32' : 'South Wing · 1–16', [(x0 + x1) / 2, 2 * H + 2.2, WING_Z[b]], groups[b]);
    });

    // Garage & Up: slabs for every floor, even before its rooms are loaded
    const garageLen = GARAGE_PER_FLOOR * STEP + 3;
    const garageFloors = garageFloorCount(suites);
    for (let f = 0; f <= garageFloors; f += 1) {
      const slab = new THREE.Mesh(track(new THREE.BoxGeometry(D + 4, 0.3, garageLen)), shellMat);
      slab.position.set(GARAGE_X, f * H, 0);
      slab.castShadow = slab.receiveShadow = true;
      groups.garage.add(slab);
    }
    titleOf('Garage & Up · OYO #90631', [GARAGE_X, garageFloors * H + 2.2, 0], groups.garage);

    // rooms
    const box = track(new THREE.BoxGeometry(W, H - 0.2, D));
    const edges = track(new THREE.EdgesGeometry(box));
    const edgeMat = track(new THREE.LineBasicMaterial({ color: 0x0b0f14 }));
    const faceGeo = track(new THREE.PlaneGeometry(W * 0.7, 1));
    const meshes = new Map<number, THREE.Mesh>();
    placed.forEach(({ suite, building, x, y, z, rotY }) => {
      const mat = track(new THREE.MeshStandardMaterial({ color: STATUS_HEX[suite.status], roughness: 0.5, metalness: 0.05 }));
      const mesh = new THREE.Mesh(box, mat);
      mesh.position.set(x, y + H / 2 + (building === 'garage' ? 0.15 : 0), z);
      mesh.rotation.y = rotY;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.suiteId = suite.id;
      mesh.add(new THREE.LineSegments(edges, edgeMat));
      const { texture, aspect } = textTexture(String(suite.id), 72);
      track(texture);
      const face = new THREE.Mesh(faceGeo, track(new THREE.MeshBasicMaterial({ map: texture, transparent: true })));
      face.scale.set(Math.min(1, aspect / 2.2), 1, 1);
      face.position.set(0, 0, D / 2 + 0.02);
      mesh.add(face);
      groups[building].add(mesh);
      meshes.set(suite.id, mesh);
    });

    const marker = new THREE.Mesh(
      track(new THREE.BoxGeometry(W + 0.5, H + 0.3, D + 0.5)),
      track(new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }))
    );
    marker.visible = false;
    scene.add(marker);

    const pickable = [...meshes.values()];
    const isShown = (m: THREE.Object3D) => m.parent?.visible !== false;

    const resize = () => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      renderer.setSize(w, h, false);
      el.style.width = '100%';
      el.style.height = '100%';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    // hover + click (a drag that orbits is not a click)
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let hovered: THREE.Mesh | null = null;
    let down: [number, number] | null = null;
    const pick = (e: PointerEvent): THREE.Mesh | null => {
      const rect = el.getBoundingClientRect();
      ptr.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ptr, camera);
      const hit = ray.intersectObjects(pickable.filter(isShown), false)[0];
      return hit ? (hit.object as THREE.Mesh) : null;
    };
    const emissive = (m: THREE.Mesh | null, hex: number) => {
      if (m) (m.material as THREE.MeshStandardMaterial).emissive.setHex(hex);
    };
    const onMove = (e: PointerEvent) => {
      const mesh = pick(e);
      if (hovered && hovered !== mesh) emissive(hovered, 0x000000);
      hovered = mesh;
      const tip = tipRef.current;
      if (mesh) {
        emissive(mesh, 0x2a2a2a);
        const suite = api.current.suites?.find(s => s.id === mesh.userData.suiteId);
        if (tip && suite) {
          const rect = mount.getBoundingClientRect();
          const garage = getBuildingForSuite(suite) === 'garage';
          tip.textContent = `${garage ? 'Room' : 'Suite'} ${suite.id} · ${STATUS_LABEL[suite.status]}${
            suite.guestName ? ` · ${suite.guestName}` : ''
          }`;
          tip.style.display = 'block';
          tip.style.left = `${e.clientX - rect.left + 14}px`;
          tip.style.top = `${e.clientY - rect.top + 10}px`;
        }
        el.style.cursor = 'pointer';
      } else {
        if (tip) tip.style.display = 'none';
        el.style.cursor = '';
      }
    };
    const onLeave = () => {
      emissive(hovered, 0x000000);
      hovered = null;
      el.style.cursor = '';
      if (tipRef.current) tipRef.current.style.display = 'none';
    };
    const onDown = (e: PointerEvent) => {
      down = [e.clientX, e.clientY];
    };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      const mesh = pick(e);
      const suite = mesh && api.current.suites?.find(s => s.id === mesh.userData.suiteId);
      if (suite) selectRef.current(suite);
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);

    let fly: { target: THREE.Vector3; position: THREE.Vector3 } | null = null;
    let frame = 0;
    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (fly) {
        controls.target.lerp(fly.target, 0.08);
        camera.position.lerp(fly.position, 0.08);
        if (camera.position.distanceTo(fly.position) < 0.3) fly = null;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    loop();

    api.current = {
      ...api.current,
      meshes,
      groups,
      controls,
      marker,
      flyTo(key) {
        const v = VIEWS[key];
        const target = new THREE.Vector3(...v.target);
        fly = { target, position: target.clone().add(new THREE.Vector3(...v.offset)) };
      },
    };

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      controls.dispose();
      scene.traverse(obj => {
        if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      disposables.forEach(d => d.dispose());
      renderer.dispose();
      el.remove();
      api.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey]);

  // live status: recolour in place
  useEffect(() => {
    api.current.suites = suites;
    api.current.meshes?.forEach((mesh, id) => {
      const suite = suites.find(s => s.id === id);
      if (suite) (mesh.material as THREE.MeshStandardMaterial).color.set(STATUS_HEX[suite.status]);
    });
  }, [suites, layoutKey]);

  // building filter: show or hide each building as a whole
  useEffect(() => {
    const groups = api.current.groups;
    if (!groups) return;
    groups.north.visible = groups.south.visible = filter !== 'garage';
    groups.garage.visible = filter !== 'sage';
    api.current.flyTo?.(filter);
  }, [filter, layoutKey]);

  // selected room outline
  useEffect(() => {
    const { marker, meshes } = api.current;
    if (!marker || !meshes) return;
    const mesh = selectedRoomId !== null ? meshes.get(selectedRoomId) : undefined;
    marker.visible = !!mesh && mesh.parent?.visible !== false;
    if (mesh) {
      marker.position.copy(mesh.position);
      marker.rotation.copy(mesh.rotation);
    }
  }, [selectedRoomId, filter, layoutKey]);

  useEffect(() => {
    if (api.current.controls) api.current.controls.autoRotate = spin;
  }, [spin, layoutKey]);

  if (failed) {
    return (
      <div className="h-[62vh] min-h-[360px] w-full bg-[#15171C] flex items-center justify-center p-6 text-center font-body text-body-sm text-white/70">
        3D isn&apos;t available in this browser (WebGL is off or unsupported). The photo map still works.
      </div>
    );
  }

  const btn =
    'px-2.5 py-1 rounded border border-white/15 bg-black/55 font-label text-label-sm transition-colors cursor-pointer whitespace-nowrap backdrop-blur-sm';

  return (
    <div className="relative h-[62vh] min-h-[360px] w-full overflow-hidden bg-[#15171C]">
      <div
        ref={mountRef}
        className="absolute inset-0"
        role="img"
        aria-label="3D model of 3101 Sage Rd: South Wing, North Building and the Garage & Up building, rooms coloured by status. The room grid in the inspector lists the same rooms."
      />
      <div
        ref={tipRef}
        className="pointer-events-none absolute z-10 hidden whitespace-nowrap rounded border border-white/15 bg-black/80 px-2 py-1 font-body text-[12px] text-white"
      />
      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
        <button
          type="button"
          aria-pressed={spin}
          onClick={() => setSpin(s => !s)}
          className={`${btn} ${spin ? 'text-white' : 'text-white/70 hover:text-white'}`}
        >
          Rotate
        </button>
        <button
          type="button"
          onClick={() => api.current.flyTo?.(filter)}
          className={`${btn} text-white/70 hover:text-white`}
        >
          Reset view
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-2.5 left-3 font-body text-[11.5px] text-white/60">
        Drag to orbit · scroll or pinch to zoom · click a room to inspect it
      </p>
    </div>
  );
};

export default PropertyMap3D;
