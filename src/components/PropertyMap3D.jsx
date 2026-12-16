import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { propertyOf } from '../constants/properties';

// PROPERTY MAP — 3D VIEW
// The same live rooms the board shows, drawn as the site: the Sage Rd suites as
// two-storey blocks (odd suites downstairs, even upstairs) in the three sections
// the desk works, and the garage building's five floors of OYO rooms behind
// them. Colour = housekeeping state; clicking a room opens its details.
export const STATUS_HEX = {
    clean: '#10b981',
    cleaning: '#f59e0b',
    dirty: '#f43f5e',
    occupied: '#0ea5e9',
    dnd: '#8b5cf6',
    maintenance: '#8b5cf6'
};

const W = 3.2;   // room width
const H = 3.2;   // storey height
const D = 6;     // room depth
const GAP = 0.15;

function cssRgb(name, fallback) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    const parts = raw.split(/[\s,]+/).map(Number).filter(n => !Number.isNaN(n));
    return parts.length >= 3 ? new THREE.Color(parts[0] / 255, parts[1] / 255, parts[2] / 255) : new THREE.Color(fallback);
}

function textTexture(text, { size = 64, color = '#0b0f14', bg = null, weight = 700 } = {}) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const font = `${weight} ${size}px Inter, system-ui, sans-serif`;
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(text).width + size * 0.8);
    canvas.height = Math.ceil(size * 1.5);
    ctx.font = font;
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { texture, aspect: canvas.width / canvas.height };
}

function labelSprite(text, height, opts) {
    const { texture, aspect } = textTexture(text, opts);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(height * aspect, height, 1);
    return sprite;
}

// Where each room sits. Positions come from the room's number, floor and wing,
// so an imported list lays itself out without extra fields.
function layout(rooms) {
    const placed = [];
    const sage = rooms.filter(r => propertyOf(r) === 'sage');
    const oyo = rooms.filter(r => propertyOf(r) === 'oyo');

    const wings = new Map();
    sage.forEach(r => {
        const key = r.wing || 'Sage Rd';
        if (!wings.has(key)) wings.set(key, []);
        wings.get(key).push(r);
    });
    const sections = [];
    let x = 0;
    [...wings.entries()].forEach(([label, list]) => {
        const minCol = Math.min(...list.map(r => Math.ceil(Number(r.id) / 2)));
        const cols = Math.max(...list.map(r => Math.ceil(Number(r.id) / 2))) - minCol + 1;
        list.forEach(r => {
            const id = Number(r.id);
            const floor = Number(r.floor) || (id % 2 ? 1 : 2);
            const col = Math.ceil(id / 2) - minCol;
            placed.push({ room: r, x: x + col * (W + GAP), y: (floor - 1) * H, z: 18 });
        });
        sections.push({ label, x0: x, x1: x + cols * (W + GAP) - GAP });
        x += cols * (W + GAP) + 6;
    });
    const sageWidth = Math.max(0, x - 6);
    const sageShift = -sageWidth / 2 + W / 2;
    placed.forEach(p => { p.x += sageShift; });
    sections.forEach(s => { s.x0 += sageShift; s.x1 += sageShift; });

    let oyoWidth = 0;
    let oyoFloors = 0;
    oyo.forEach(r => {
        const id = Number(r.id);
        const floor = Number(r.floor) || Math.floor(id / 100);
        const n = id % 100;
        oyoWidth = Math.max(oyoWidth, n * (W + GAP));
        oyoFloors = Math.max(oyoFloors, floor);
        placed.push({ room: r, x: (n - 1) * (W + GAP), y: (floor - 1) * H, z: -14 });
    });
    const oyoShift = -oyoWidth / 2 + W / 2;
    placed.forEach(p => { if (propertyOf(p.room) === 'oyo') p.x += oyoShift; });

    return { placed, sections, sageWidth, oyoWidth, oyoFloors };
}

const VIEWS = {
    all: { target: [0, 3, 2], offset: [48, 46, 70] },
    sage: { target: [0, 2, 18], offset: [22, 26, 44] },
    oyo: { target: [0, 8, -14], offset: [26, 22, 50] }
};

export default function PropertyMap3D({ rooms = [], onOpenRoom, statusLabels = {} }) {
    const mountRef = useRef(null);
    const tipRef = useRef(null);
    const api = useRef({});
    const [view, setView] = useState('all');
    const [spin, setSpin] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const openRef = useRef(onOpenRoom);
    openRef.current = onOpenRoom;
    const labelsRef = useRef(statusLabels);
    labelsRef.current = statusLabels;

    // The layout key changes only when rooms are added or removed; status
    // changes recolour the existing blocks below without rebuilding the scene.
    const layoutKey = rooms.map(r => `${r.id}:${r.floor}:${r.wing}`).join('|');

    useEffect(() => {
        const mount = mountRef.current;
        if (!mount) return undefined;
        const { placed, sections, sageWidth, oyoWidth, oyoFloors } = layout(rooms);
        const disposables = [];
        const track = (obj) => { disposables.push(obj); return obj; };

        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        mount.appendChild(renderer.domElement);
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.touchAction = 'none';

        const bg = cssRgb('--shell-950', '#0a0e13');
        const surface = cssRgb('--shell-800', '#1a222c');
        const scene = new THREE.Scene();
        scene.background = bg;
        scene.fog = new THREE.Fog(bg, 140, 300);

        const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 800);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.maxPolarAngle = Math.PI / 2.1;
        controls.minDistance = 12;
        controls.maxDistance = 240;
        controls.autoRotateSpeed = 0.5;
        camera.position.set(...VIEWS.all.offset);
        controls.target.set(...VIEWS.all.target);

        scene.add(new THREE.HemisphereLight(0xdfe8f5, 0x1a222c, 1.6));
        const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
        sun.position.set(-50, 80, 45);
        sun.castShadow = true;
        Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80 });
        sun.shadow.mapSize.set(2048, 2048);
        scene.add(sun);

        const flat = (color) => track(new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
        const plane = (w, d, mat, pos) => {
            const geo = track(new THREE.PlaneGeometry(w, d));
            const mesh = new THREE.Mesh(geo, mat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.set(...pos);
            mesh.receiveShadow = true;
            scene.add(mesh);
            return mesh;
        };
        const lotW = Math.max(sageWidth, oyoWidth) + 24;
        plane(500, 500, flat(bg.clone().offsetHSL(0, 0, 0.03)), [0, 0, 0]);
        plane(lotW, 56, flat(surface), [0, 0.02, 2]);
        plane(500, 10, flat(0x05080b), [0, 0.03, 34]);
        const road = labelSprite('SAGE RD', 2, { color: '#8c99a8', weight: 600 });
        road.position.set(-lotW / 2 - 4, 1, 34);
        scene.add(road);

        // each building's structure, labels and rooms live in one group, so the
        // building filter shows or hides the whole thing
        const groups = { sage: new THREE.Group(), oyo: new THREE.Group() };
        scene.add(groups.sage, groups.oyo);

        // garage structure: slabs between floors and a roof
        const shellMat = track(new THREE.MeshStandardMaterial({ color: surface.clone().offsetHSL(0, 0, 0.06), roughness: 0.7 }));
        if (oyoFloors > 0) {
            for (let f = 0; f <= oyoFloors; f += 1) {
                const slab = new THREE.Mesh(track(new THREE.BoxGeometry(oyoWidth + 4, 0.3, D + 4)), shellMat);
                slab.position.set(0, f * H, -14);
                slab.castShadow = slab.receiveShadow = true;
                groups.oyo.add(slab);
            }
            const title = labelSprite(`OYO garage building · ${oyoFloors} floors`, 1.6, { color: '#0b0f14', bg: '#e8edf3' });
            title.position.set(0, oyoFloors * H + 2.4, -14);
            groups.oyo.add(title);
        }
        if (sageWidth > 0) {
            const title = labelSprite('Sage Rd suites', 1.6, { color: '#0b0f14', bg: '#e8edf3' });
            title.position.set(0, 2 * H + 3.4, 18);
            groups.sage.add(title);
            sections.forEach(s => {
                const roof = new THREE.Mesh(track(new THREE.BoxGeometry(s.x1 - s.x0 + 1, 0.3, D + 1.4)), shellMat);
                roof.position.set((s.x0 + s.x1) / 2 - W / 2, 2 * H + 0.15, 18);
                roof.castShadow = true;
                groups.sage.add(roof);
                const tag = labelSprite(s.label, 0.9, { color: '#8c99a8', weight: 600 });
                tag.position.set((s.x0 + s.x1) / 2 - W / 2, 2 * H + 1.3, 18);
                groups.sage.add(tag);
            });
        }

        // rooms
        const box = track(new THREE.BoxGeometry(W, H - 0.2, D));
        const edges = track(new THREE.EdgesGeometry(box));
        const edgeMat = track(new THREE.LineBasicMaterial({ color: 0x0b0f14 }));
        const faceGeo = track(new THREE.PlaneGeometry(W * 0.7, 1));
        const meshes = new Map();
        placed.forEach(({ room, x, y, z }) => {
            const mat = new THREE.MeshStandardMaterial({ color: STATUS_HEX[room.status] || STATUS_HEX.dirty, roughness: 0.5, metalness: 0.05 });
            track(mat);
            const mesh = new THREE.Mesh(box, mat);
            mesh.position.set(x, y + H / 2 + (propertyOf(room) === 'oyo' ? 0.15 : 0), z);
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.userData.roomId = room.id;
            mesh.add(new THREE.LineSegments(edges, edgeMat));
            const { texture, aspect } = textTexture(String(room.id), { size: 72 });
            track(texture);
            const faceMat = track(new THREE.MeshBasicMaterial({ map: texture, transparent: true }));
            const face = new THREE.Mesh(faceGeo, faceMat);
            face.scale.set(Math.min(1, aspect / 2.2), 1, 1);
            face.position.set(0, 0, D / 2 + 0.02);
            mesh.add(face);
            groups[propertyOf(room)].add(mesh);
            meshes.set(String(room.id), mesh);
        });
        const pickable = [...meshes.values()];
        const isShown = (mesh) => mesh.parent?.visible !== false;

        const resize = () => {
            const w = mount.clientWidth || 1;
            const h = mount.clientHeight || 1;
            renderer.setSize(w, h, false);
            renderer.domElement.style.width = '100%';
            renderer.domElement.style.height = '100%';
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        };
        const ro = new ResizeObserver(resize);
        ro.observe(mount);
        resize();

        // hover + click (a drag that orbits is not a click)
        const ray = new THREE.Raycaster();
        const ptr = new THREE.Vector2();
        let hovered = null;
        let down = null;
        const pick = (e) => {
            const rect = renderer.domElement.getBoundingClientRect();
            ptr.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
            ray.setFromCamera(ptr, camera);
            const hit = ray.intersectObjects(pickable.filter(isShown), false)[0];
            return hit ? hit.object : null;
        };
        const onMove = (e) => {
            const mesh = pick(e);
            if (hovered && hovered !== mesh) hovered.material.emissive.setHex(0x000000);
            hovered = mesh;
            const tip = tipRef.current;
            if (mesh) {
                mesh.material.emissive.setHex(0x2a2a2a);
                const room = api.current.rooms?.find(r => String(r.id) === String(mesh.userData.roomId));
                if (tip && room) {
                    const rect = mount.getBoundingClientRect();
                    const label = labelsRef.current[room.status] || room.status;
                    tip.textContent = `${propertyOf(room) === 'oyo' ? 'Room' : 'Suite'} ${room.id} · ${label}${room.notes ? ` · ${room.notes}` : ''}`;
                    tip.style.display = 'block';
                    tip.style.left = `${e.clientX - rect.left + 14}px`;
                    tip.style.top = `${e.clientY - rect.top + 10}px`;
                }
                renderer.domElement.style.cursor = 'pointer';
            } else {
                if (tip) tip.style.display = 'none';
                renderer.domElement.style.cursor = '';
            }
        };
        const onLeave = () => { if (tipRef.current) tipRef.current.style.display = 'none'; };
        const onDown = (e) => { down = [e.clientX, e.clientY]; };
        const onUp = (e) => {
            if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
            const mesh = pick(e);
            if (mesh) openRef.current?.(mesh.userData.roomId);
        };
        const el = renderer.domElement;
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerleave', onLeave);
        el.addEventListener('pointerdown', onDown);
        el.addEventListener('pointerup', onUp);

        let fly = null;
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
            flyTo(key) {
                const v = VIEWS[key] || VIEWS.all;
                const target = new THREE.Vector3(...v.target);
                fly = { target, position: target.clone().add(new THREE.Vector3(...v.offset)) };
            }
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
                if (obj.isSprite) { obj.material.map?.dispose(); obj.material.dispose(); }
            });
            disposables.forEach(d => d.dispose?.());
            renderer.dispose();
            el.remove();
            api.current = {};
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [layoutKey]);

    // live status: recolour in place
    useEffect(() => {
        api.current.rooms = rooms;
        const meshes = api.current.meshes;
        if (!meshes) return;
        rooms.forEach(room => {
            const mesh = meshes.get(String(room.id));
            if (mesh) mesh.material.color.set(STATUS_HEX[room.status] || STATUS_HEX.dirty);
        });
    }, [rooms, layoutKey]);

    useEffect(() => {
        const groups = api.current.groups;
        if (!groups) return;
        Object.entries(groups).forEach(([key, group]) => { group.visible = view === 'all' || view === key; });
        api.current.flyTo?.(view);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [view, layoutKey]);

    useEffect(() => {
        if (api.current.controls) api.current.controls.autoRotate = spin;
    }, [spin, layoutKey]);

    const btn = 'h-8 cursor-pointer rounded-md px-2.5 text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60';

    return (
        <div className="relative h-[60vh] min-h-[340px] w-full overflow-hidden rounded-xl border border-fg/10">
            <div ref={mountRef} className="absolute inset-0" aria-label="3D map of the property. Use the grid view for a keyboard-friendly list." role="img" />
            <div ref={tipRef} className="pointer-events-none absolute z-10 hidden whitespace-nowrap rounded-md border border-fg/10 bg-black/80 px-2 py-1 text-[11px] font-semibold text-white" />
            <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
                <div className="flex overflow-hidden rounded-md border border-fg/10 bg-shell-850/90" role="group" aria-label="Show building">
                    {[['all', 'All'], ['sage', 'Sage Rd'], ['oyo', 'OYO']].map(([key, label]) => (
                        <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}
                            className={`${btn} rounded-none ${view === key ? 'bg-brand-500 text-white' : 'text-fg-muted hover:text-fg'}`}>{label}</button>
                    ))}
                </div>
                <button type="button" aria-pressed={spin} onClick={() => setSpin(s => !s)}
                    className={`${btn} border border-fg/10 bg-shell-850/90 ${spin ? 'text-fg' : 'text-fg-muted'}`}>
                    <i className="fa-solid fa-rotate mr-1" aria-hidden="true"></i>Rotate
                </button>
                <button type="button" onClick={() => api.current.flyTo?.(view)}
                    className={`${btn} border border-fg/10 bg-shell-850/90 text-fg-muted hover:text-fg`}>Reset view</button>
            </div>
            <p className="pointer-events-none absolute bottom-2 left-3 text-[10.5px] font-semibold text-fg-subtle">Drag to orbit · scroll or pinch to zoom · click a room to open it</p>
        </div>
    );
}
