/**
 * viewer3d.js — BagViewer for the Habi product detail page (SDD §11, DSD §4).
 *
 * Contract (M2–M3):
 *   - `new BagViewer(container, config)` initializes and renders synchronously,
 *     or throws an error with `name === 'WebGLUnavailableError'` when WebGL is
 *     unavailable.
 *   - Methods: rotate(h, v), setAutoRotate(enabled), setActive(active),
 *     setInside(inside, { animate }), reset(), dispose().
 *   - OrbitControls pointer/touch orbit with damping (disabled under reduced
 *     motion); exterior idle auto-rotation at 1.5°/s after 3 s without interaction;
 *     setActive(false) suspends the frame loop (hidden Photos, closed dialog,
 *     hidden tab); ResizeObserver handles reparenting/dialog resizing.
 *   - renderer/camera/controls are exposed as public fields for manual
 *     inspection (not test hooks).
 *   - dispose() releases geometry, materials, textures, controls, observer,
 *     listeners and the frame loop.
 *
 * Reversible interior inspection with rim-hinged handles and envelope flap.
 * Dispatches 'viewchange', 'contextlost' and 'contextrestored' events.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildBag } from './bagFactory.js';

const IDLE_DELAY_MS = 3000;
const AUTO_ROTATE_DEG_PER_SEC = 1.5;
const MAX_PIXEL_RATIO = 2;
const FLAP_OPEN_ANGLE = -Math.PI * 0.98;
const TONE_MAPPING_EXPOSURE = 0.85;

// Khronos PBR Neutral tone mapping, installed as three's CustomToneMapping
// (r160 predates THREE.NeutralToneMapping). ACES shifts saturated reds toward
// orange and washes out the dyed strips. This mapper keeps each texture's hue
// and saturation and compresses only the brightest highlights.
const CUSTOM_TONE_MAPPING_STUB = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    CUSTOM_TONE_MAPPING_STUB,
    `vec3 CustomToneMapping( vec3 color ) {
        const float startCompression = 0.8 - 0.04;
        const float desaturation = 0.15;
        color *= toneMappingExposure;
        float x = min( color.r, min( color.g, color.b ) );
        float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
        color -= offset;
        float peak = max( color.r, max( color.g, color.b ) );
        if ( peak < startCompression ) return color;
        float d = 1.0 - startCompression;
        float newPeak = 1.0 - d * d / ( peak + d - startCompression );
        color *= newPeak / peak;
        float g = 1.0 - 1.0 / ( desaturation * ( peak - newPeak ) + 1.0 );
        return mix( color, vec3( newPeak ), g );
    }`,
);

// Published --ease-weave: cubic-bezier(.2, .7, .2, 1).
function viewEase(progress) {
    let low = 0;
    let high = 1;
    let t = progress;
    for (let i = 0; i < 10; i++) {
        const x = 0.6 * t * (1 - t) + t * t * t;
        if (Math.abs(x - progress) < 0.0001) break;
        if (x < progress) low = t;
        else high = t;
        t = (low + high) / 2;
    }
    return 2.1 * t * (1 - t) * (1 - t) + 3 * t * t * (1 - t) + t * t * t;
}

function webglUnavailableError() {
    const error = new Error('WebGL is unavailable in this browser.');
    error.name = 'WebGLUnavailableError';
    return error;
}


/** Soft radial contact-shadow disc drawn on a canvas (original asset). */
function makeContactShadowTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(
        size / 2, size / 2, size * 0.08,
        size / 2, size / 2, size / 2,
    );
    gradient.addColorStop(0, 'rgba(0,0,0,0.38)');
    gradient.addColorStop(0.55, 'rgba(0,0,0,0.16)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

/**
 * Procedural equirect studio environment (original asset): warm-to-neutral
 * vertical gradient with softbox highlights, PMREM'd into scene.environment
 * so metal hardware and weave get believable reflections.
 */
function makeEnvironmentCanvas() {
    const width = 512;
    const height = 256;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#fff6e8');
    sky.addColorStop(0.45, '#dfe4ec');
    sky.addColorStop(0.75, '#9a938a');
    sky.addColorStop(1, '#57504a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    const softbox = (x, y, r, alpha) => {
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    };
    softbox(width * 0.3, height * 0.22, width * 0.16, 0.95);
    softbox(width * 0.72, height * 0.3, width * 0.12, 0.8);
    softbox(width * 0.5, height * 0.12, width * 0.1, 0.9);
    softbox(width * 0.12, height * 0.35, width * 0.08, 0.6);
    softbox(width * 0.9, height * 0.4, width * 0.08, 0.6);
    return canvas;
}

/**
 * Woven band for the podium (original asset): an over-one, under-one plait of
 * cream and rust strips with gold edge stripes, matching the site's weave motif.
 * One tile spans the band height. Callers repeat it around the circumference.
 */
function makeWovenBandTexture() {
    // Six 18px cells across and three down keep the tile seamless when it repeats.
    const cell = 18;
    const edge = 5;
    const width = cell * 6;
    const height = cell * 3 + edge * 2;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#c8962e';
    ctx.fillRect(0, 0, width, height);
    const colors = ['#efe2c8', '#a8462c'];
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 6; col++) {
            const x = col * cell;
            const y = edge + row * cell;
            const horizontal = (row + col) % 2 === 0;
            ctx.fillStyle = colors[(horizontal ? row : col) % 2];
            ctx.fillRect(x, y, cell, cell);
            // Shade the strip across its width so each crossing reads as woven.
            const shade = horizontal
                ? ctx.createLinearGradient(x, y, x, y + cell)
                : ctx.createLinearGradient(x, y, x + cell, y);
            shade.addColorStop(0, 'rgba(0,0,0,0.16)');
            shade.addColorStop(0.5, 'rgba(255,255,255,0.08)');
            shade.addColorStop(1, 'rgba(0,0,0,0.2)');
            ctx.fillStyle = shade;
            ctx.fillRect(x, y, cell, cell);
        }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, edge - 1, width, 1);
    ctx.fillRect(0, height - edge, width, 1);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    return texture;
}

export class BagViewer extends THREE.EventDispatcher {
    static async create(container, config, labels, signal) {
        signal.throwIfAborted();
        if (!config.model) return new BagViewer(container, config, labels);

        const response = await fetch(config.model, { signal });
        if (!response.ok) throw new Error(`Bag model returned HTTP ${response.status}`);
        const { scene: bag } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
        try {
            signal.throwIfAborted();
            // The authored files use metres. The existing studio and controls use centimetres.
            bag.scale.setScalar(100);
            bag.updateMatrixWorld(true);
            const interior = bag.getObjectByName('Interior');
            const target = bag.getObjectByName('InteriorTarget').getWorldPosition(new THREE.Vector3());
            const size = new THREE.Box3().setFromObject(interior, true).getSize(new THREE.Vector3());
            const handles = [];
            for (const [name, openAngle] of [['HandlePivot_Front', 1.30], ['HandlePivot_Back', -1.30]]) {
                const pivot = bag.getObjectByName(name);
                if (pivot) handles.push({ pivot, openAngle });
            }
            const drawstring = [];
            bag.traverse(node => {
                const index = node.morphTargetDictionary?.Loosen;
                if (index !== undefined) drawstring.push({ mesh: node, index });
            });
            const flap = bag.getObjectByName('FlapPivot') ?? bag.getObjectByName('TabPivot');
            bag.userData = {
                bodyDimensions: { width: size.x, height: size.y, depth: size.z },
                inspectionTarget: target,
                openingWidth: size.x,
                handles,
                flap,
                flapAngle: flap?.userData.openAngle ?? -Math.PI * 2 / 3,
                drawstring,
            };
            return new BagViewer(container, config, labels, bag);
        } catch (error) {
            disposeObject(bag);
            throw error;
        }
    }

    /**
     * @param {HTMLElement} container element the canvas is appended to
     * @param {object} config three_config object from GET /api/product/{slug}/3d
     * @param {{exterior?: string, interior?: string}} labels canvas accessible
     *   names, translated by the caller (components/ProductViewer.tsx)
     */
    constructor(container, config, labels = {}, model = null) {
        super();

        if (!(container instanceof HTMLElement)) {
            throw new TypeError('BagViewer requires a container element.');
        }
        this.container = container;
        this._labels = { exterior: labels.exterior ?? '', interior: labels.interior ?? '' };

        this._disposed = false;
        this._active = true;
        this._loopRunning = false;
        this._contextLost = false;
        this._autoRotateEnabled = true;
        this._lastInteraction = performance.now();
        this.isInside = false;
        this._transition = null;
        this._exteriorView = null;

        // Reduced motion is owned by the viewer: no auto-rotation and no
        // damping inertia while the preference is active; changes apply live.
        this._motionQuery = typeof window.matchMedia === 'function'
            ? window.matchMedia('(prefers-reduced-motion: reduce)')
            : null;
        this._reducedMotion = this._motionQuery?.matches === true;

        let renderer;
        try {
            renderer = new THREE.WebGLRenderer({
                antialias: true,
                alpha: true,
                powerPreference: 'high-performance',
            });
        } catch {
            throw webglUnavailableError();
        }
        this.renderer = renderer;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.CustomToneMapping;
        renderer.toneMappingExposure = TONE_MAPPING_EXPOSURE;

        const canvas = renderer.domElement;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', this._labels.exterior);
        canvas.style.display = 'block';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.touchAction = 'none'; // OrbitControls handles touch
        container.appendChild(canvas);

        // No scene background: the transparent canvas shows the panel's CSS
        // studio gradient, which frames the bag better than one flat color.
        this.scene = new THREE.Scene();
        this._applyEnvironment();

        this.camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1000);

        this._addStudioLights();
        this._addGround();

        // Size the canvas/camera before framing so the fit uses the real
        // container aspect (inline panel or fullscreen dialog).
        this._resize();

        this.bag = model ?? buildBag(config);
        // Shadows on everything except deliberate no-shadow detail (stitch
        // dashes, decals), and max anisotropy (capped) on every bag texture so
        // the weave stays crisp at grazing angles.
        const maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this.bag.traverse((node) => {
            if (!node.isMesh) return;
            node.castShadow = !node.userData.noShadow;
            node.receiveShadow = true;
            const list = Array.isArray(node.material) ? node.material : [node.material];
            for (const material of list) {
                if (!material) continue;
                for (const value of Object.values(material)) {
                    if (value && value.isTexture) value.anisotropy = maxAnisotropy;
                }
            }
        });
        this.scene.add(this.bag);
        const interior = this.bag.userData;
        const dims = interior.bodyDimensions;
        this._bodyRadius = Math.hypot(dims.width, dims.height, dims.depth) / 2;
        this._flapAngle = interior.flapAngle ?? FLAP_OPEN_ANGLE;
        if (interior.inspectionTarget) {
            // Frame the mouth of the bag. Folded handles can extend far past the rim.
            this._inspectionTarget = interior.inspectionTarget;
            this._inspectionRadius = interior.openingWidth * 0.64;
        } else {
            for (const { pivot, openAngle } of interior.handles ?? []) pivot.rotation.x = openAngle;
            if (interior.flap) interior.flap.rotation.x = this._flapAngle;
            const inspectionBox = new THREE.Box3().setFromObject(this.bag);
            this._inspectionRadius = inspectionBox.getBoundingSphere(new THREE.Sphere()).radius;
            this._inspectionTarget = inspectionBox.getCenter(new THREE.Vector3());
            for (const { pivot } of interior.handles ?? []) pivot.rotation.x = 0;
            if (interior.flap) interior.flap.rotation.x = 0;
        }
        const box = new THREE.Box3().setFromObject(this.bag);
        const sphere = box.getBoundingSphere(new THREE.Sphere());
        const radius = Math.max(sphere.radius, 1);
        this._addPodium(box);
        // Frame the bag together with its podium.
        const stage = box.clone().union(this._podiumBox);
        const stageSphere = stage.getBoundingSphere(new THREE.Sphere());
        this._positionLights(sphere, radius);
        this._frameBag(box, stageSphere, Math.max(stageSphere.radius, 1));

        this.controls = new OrbitControls(this.camera, canvas);
        this.controls.enableDamping = !this._reducedMotion;
        this.controls.dampingFactor = 0.08;
        this.controls.enablePan = false;
        this.controls.minPolarAngle = 0.15;
        this.controls.maxPolarAngle = 1.45;
        this.controls.rotateSpeed = 0.9;
        // 1.5°/s: OrbitControls treats speed 2.0 as 12°/s at 60 fps.
        this.controls.autoRotateSpeed = AUTO_ROTATE_DEG_PER_SEC / 6;
        this.controls.autoRotate = false;
        this.controls.target.copy(this._initialTarget);
        this.controls.update();

        this._clock = new THREE.Clock();
        this._bindEvents();

        this._updateLoopState();
        // Synchronous first frame: the constructor must render before returning.
        this.renderer.render(this.scene, this.camera);
    }

    /* -------------------------------------------------- scene assembly */

    _applyEnvironment() {
        // PMREMGenerator is core three (vendored r160); no extra addons. The
        // env map only feeds PBR reflections — lighting stays explicit.
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const source = new THREE.CanvasTexture(makeEnvironmentCanvas());
        source.mapping = THREE.EquirectangularReflectionMapping;
        source.colorSpace = THREE.SRGBColorSpace;
        const envMap = pmrem.fromEquirectangular(source).texture;
        source.dispose();
        pmrem.dispose();
        this.scene.environment = envMap;
        this._environmentMap = envMap;
    }

    _addStudioLights() {
        this.scene.add(new THREE.HemisphereLight(0xfffaf2, 0x857a70, 0.65));
        this.scene.add(new THREE.AmbientLight(0xfffaf2, 0.16));

        const key = new THREE.DirectionalLight(0xfff5e6, 2.25);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.bias = -0.0004;
        key.shadow.radius = 6;
        this.scene.add(key);
        this._keyLight = key;

        const rim = new THREE.DirectionalLight(0xffe6c5, 1.1);
        this.scene.add(rim);
        this._rimLight = rim;

        const fill = new THREE.DirectionalLight(0xe8eef8, 0.55);
        this.scene.add(fill);
        this._fillLight = fill;
    }

    _positionLights(sphere, radius) {
        this._keyLight.position.copy(sphere.center).add(
            new THREE.Vector3(radius * 1.6, radius * 1.8, radius * 0.95),
        );
        this._rimLight.position.copy(sphere.center).add(
            new THREE.Vector3(-radius * 1.4, radius * 1.1, -radius * 1.7),
        );
        this._fillLight.position.copy(sphere.center).add(
            new THREE.Vector3(-radius * 1.3, radius * 0.6, radius * 1.3),
        );
    }

    _addGround() {
        this.ground = new THREE.Mesh(
            new THREE.PlaneGeometry(400, 400),
            new THREE.ShadowMaterial({ opacity: 0.22 }),
        );
        this.ground.rotation.x = -Math.PI / 2;
        this.ground.position.y = -0.05;
        this.ground.receiveShadow = true;
        this.scene.add(this.ground);

        // Soft contact shadow disc for grounding under the bag.
        this._contactShadow = new THREE.Mesh(
            new THREE.PlaneGeometry(1, 1),
            new THREE.MeshBasicMaterial({
                map: makeContactShadowTexture(),
                transparent: true,
                depthWrite: false,
            }),
        );
        this._contactShadow.rotation.x = -Math.PI / 2;
        this._contactShadow.position.y = 0.02;
        this.scene.add(this._contactShadow);
    }

    /**
     * Round stone plinth under the bag, sized to its footprint: a softly
     * rounded top edge, a woven band around the side, and the shadow-catching
     * floor moved down to its base.
     */
    _addPodium(box) {
        const top = box.min.y;
        const halfDiagonal = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
        const radius = Math.max(halfDiagonal * 1.08, 6);
        const height = radius * 0.3;
        const bevel = Math.min(radius * 0.06, height * 0.3);
        const centerX = (box.min.x + box.max.x) / 2;
        const centerZ = (box.min.z + box.max.z) / 2;

        // Lathe profile from the axis outward, top to bottom.
        const profile = [new THREE.Vector2(0, 0), new THREE.Vector2(radius - bevel, 0)];
        for (let i = 1; i <= 6; i++) {
            const angle = (i / 6) * (Math.PI / 2);
            profile.push(new THREE.Vector2(
                radius - bevel + Math.sin(angle) * bevel,
                -bevel + Math.cos(angle) * bevel,
            ));
        }
        profile.push(new THREE.Vector2(radius, -height), new THREE.Vector2(0, -height));
        const stone = new THREE.Mesh(
            new THREE.LatheGeometry(profile, 96),
            new THREE.MeshStandardMaterial({ color: 0xe4d3b8, roughness: 0.86, metalness: 0 }),
        );

        const bandHeight = height * 0.46;
        const band = new THREE.Mesh(
            new THREE.CylinderGeometry(radius * 1.004, radius * 1.004, bandHeight, 96, 1, true),
            new THREE.MeshStandardMaterial({ map: makeWovenBandTexture(), roughness: 0.9, metalness: 0 }),
        );
        // Square-ish weave cells: one tile per band height around the rim.
        band.material.map.repeat.x = Math.round((2 * Math.PI * radius) / (bandHeight * (108 / 64)));
        band.position.y = -height * 0.52;

        const podium = new THREE.Group();
        podium.add(stone, band);
        podium.position.set(centerX, top, centerZ);
        for (const mesh of [stone, band]) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;
        }
        this.scene.add(podium);
        this._podium = podium;
        this._podiumRadius = radius;
        this._podiumBox = new THREE.Box3(
            new THREE.Vector3(centerX - radius, top - height, centerZ - radius),
            new THREE.Vector3(centerX + radius, top, centerZ + radius),
        );

        this.ground.position.y = top - height - 0.05;
        this._contactShadow.position.y = top + 0.02;
    }

    _frameBag(box, sphere, radius) {
        // Fit by the narrower of vertical/horizontal fov so all shapes frame
        // practically in both the inline panel and the fullscreen dialog.
        const vFov = THREE.MathUtils.degToRad(this.camera.fov);
        const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
        const fitFov = Math.min(vFov, hFov);
        const distance = (radius / Math.sin(fitFov / 2)) * 1.12;
        this._frameRadius = radius;
        this._fitDistance = distance;

        this._initialTarget = sphere.center.clone();
        this._initialCameraPosition = new THREE.Vector3().setFromSphericalCoords(
            distance,
            THREE.MathUtils.degToRad(66),
            THREE.MathUtils.degToRad(35),
        ).add(this._initialTarget);

        this.camera.near = Math.max(radius / 100, 0.05);
        this.camera.far = distance * 20;
        this.camera.position.copy(this._initialCameraPosition);
        this.camera.lookAt(this._initialTarget);
        this.camera.updateProjectionMatrix();

        // Fit the key-light shadow frustum and ground contact to the bag.
        const span = radius * 2.4;
        const shadowCamera = this._keyLight.shadow.camera;
        shadowCamera.left = -span;
        shadowCamera.right = span;
        shadowCamera.top = span;
        shadowCamera.bottom = -span;
        shadowCamera.near = 0.1;
        shadowCamera.far = distance * 4;
        shadowCamera.updateProjectionMatrix();
        this._keyLight.target.position.copy(sphere.center);
        this._keyLight.target.updateMatrixWorld();

        const footprint = Math.max(
            box.max.x - box.min.x,
            box.max.z - box.min.z,
            1,
        );
        this._contactShadow.scale.setScalar(Math.min(footprint * 1.7, this._podiumRadius * 1.9));
        this._contactShadow.position.x = sphere.center.x;
        this._contactShadow.position.z = sphere.center.z;
    }

    /* ---------------------------------------------------------- events */

    _bindEvents() {
        this._onResize = () => this._resize();
        this._resizeObserver = new ResizeObserver(this._onResize);
        this._resizeObserver.observe(this.container);

        this._onControlStart = () => { this._lastInteraction = performance.now(); };
        this._onControlEnd = () => { this._lastInteraction = performance.now(); };
        this.controls.addEventListener('start', this._onControlStart);
        this.controls.addEventListener('end', this._onControlEnd);

        this._onVisibility = () => this._updateLoopState();
        document.addEventListener('visibilitychange', this._onVisibility);

        this._onMotionChange = (event) => {
            this._reducedMotion = event.matches;
            this.controls.enableDamping = !this._reducedMotion;
            if (this._reducedMotion) this.controls.autoRotate = false;
            if (this._reducedMotion) this._finishTransition();
        };
        this._motionQuery?.addEventListener?.('change', this._onMotionChange);

        this._onContextLost = (event) => {
            event.preventDefault();
            this._contextLost = true;
            this._updateLoopState();
            this.dispatchEvent({ type: 'contextlost' });
        };
        this._onContextRestored = () => {
            this._contextLost = false;
            this._updateLoopState();
            this.dispatchEvent({ type: 'contextrestored' });
        };
        this.renderer.domElement.addEventListener('webglcontextlost', this._onContextLost, false);
        this.renderer.domElement.addEventListener('webglcontextrestored', this._onContextRestored, false);

        this._onPageHide = () => this.dispose();
        window.addEventListener('pagehide', this._onPageHide, { once: true });
    }

    /* ------------------------------------------------------- frame loop */

    _shouldRun() {
        return !this._disposed && this._active && !this._contextLost
            && !document.hidden;
    }

    _updateLoopState() {
        if (this._disposed) return;
        const shouldRun = this._shouldRun();
        if (shouldRun && !this._loopRunning) {
            this._clock.getDelta(); // flush pause duration
            this.renderer.setAnimationLoop(this._onFrame);
            this._loopRunning = true;
        } else if (!shouldRun && this._loopRunning) {
            this.renderer.setAnimationLoop(null);
            this._loopRunning = false;
        }
    }

    _onFrame = () => {
        if (this._disposed) return;
        const deltaTime = this._clock.getDelta();
        const idle = performance.now() - this._lastInteraction > IDLE_DELAY_MS;
        this.controls.autoRotate = this._autoRotateEnabled
            && !this._reducedMotion
            && !this.isInside
            && !this._transition
            && idle
            && this._active;
        const hadTransition = !!this._transition;
        if (this._transition) this._advanceTransition(deltaTime * 1000);
        // deltaTime keeps the 1.5°/s idle rotation frame-rate independent.
        this.controls.update(deltaTime);
        // A completed transition owns the final pose: OrbitControls' update
        // above must not reintroduce residual damping on the exact restore.
        if (hadTransition && !this._transition && this._transitionDestination) {
            this.camera.position.copy(this._transitionDestination.camera);
            this.controls.target.copy(this._transitionDestination.target);
        }
        this.renderer.render(this.scene, this.camera);
    };

    /* ------------------------------------------------------ public API */
    /**
     * Switch inspection modes. Reversal retargets the current camera/flap pose;
     * the original exterior orbit/zoom is retained until the return completes.
     * Keyboard callers and reduced motion use an immediate equivalent state.
     */
    setInside(inside, { animate = true } = {}) {
        if (this._disposed || this._contextLost || inside === this.isInside) return;
        const duration = getComputedStyle(this.container).getPropertyValue('--duration-viewer').trim();
        this._viewDuration = (parseFloat(duration) || 0) * (duration.endsWith('ms') ? 1 : 1000);
        this._clearInertia();
        if (inside && !this._exteriorView) {
            this._exteriorView = {
                camera: this.camera.position.clone(),
                target: this.controls.target.clone(),
            };
        }
        this.isInside = inside;
        this._lastInteraction = performance.now();
        this.controls.minPolarAngle = 0.15;
        this.controls.maxPolarAngle = inside ? 1.25 : 1.45;
        this.controls.minDistance = inside ? this._bodyRadius * 1.1 : 0;
        this.controls.maxDistance = inside ? this._insideDistance() * 1.8 : Infinity;
        this._transition = {
            elapsed: 0,
            fromCamera: this.camera.position.clone(),
            fromTarget: this.controls.target.clone(),
            toCamera: inside ? this._insidePosition() : this._exteriorView.camera.clone(),
            toTarget: inside ? this._inspectionTarget : this._exteriorView.target,
            fromFlap: this.bag.userData.flap?.rotation.x ?? 0,
            toFlap: inside ? this._flapAngle : 0,
            fromGather: this._gather ?? 0,
            fromHandles: (this.bag.userData.handles ?? []).map(({ pivot }) => pivot.rotation.x),
        };
        this.controls.enabled = false;
        this.renderer.domElement.setAttribute('aria-label', inside ? this._labels.interior : this._labels.exterior);
        if (!animate || this._reducedMotion || !this._shouldRun()) this._finishTransition();
        this.dispatchEvent({ type: 'viewchange', inside });
    }

    _insideDistance() {
        const vertical = THREE.MathUtils.degToRad(this.camera.fov);
        const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * this.camera.aspect);
        return this._inspectionRadius * 1.06 / Math.sin(Math.min(vertical, horizontal) / 2);
    }

    _insidePosition() {
        return new THREE.Vector3().setFromSphericalCoords(
            this._insideDistance(), this.bag.userData.inspectionTarget ? 0.24 : 0.55, 0.12,
        ).add(this._inspectionTarget);
    }


    _clearInertia() {
        const damping = this.controls.enableDamping;
        this.controls.enableDamping = false;
        this.controls.autoRotate = false;
        this.controls.update();
        this.controls.enableDamping = damping;
    }

    _advanceTransition(elapsed) {
        const transition = this._transition;
        if (!transition) return;
        transition.elapsed = Math.min(this._viewDuration, transition.elapsed + elapsed);
        const progress = this._viewDuration > 0 ? transition.elapsed / this._viewDuration : 1;
        const amount = progress === 1 ? 1 : viewEase(progress);
        if (progress === 1) {
            this.camera.position.copy(transition.toCamera);
            this.controls.target.copy(transition.toTarget);
        } else {
            this.camera.position.lerpVectors(transition.fromCamera, transition.toCamera, amount);
            this.controls.target.lerpVectors(transition.fromTarget, transition.toTarget, amount);
        }
        if (this.bag.userData.flap) {
            this.bag.userData.flap.rotation.x = THREE.MathUtils.lerp(
                transition.fromFlap, transition.toFlap, amount,
            );
        }
        this._gather = THREE.MathUtils.lerp(transition.fromGather, this.isInside ? 1 : 0, amount);
        for (const { mesh, index } of this.bag.userData.drawstring ?? []) {
            mesh.morphTargetInfluences[index] = this._gather;
        }
        (this.bag.userData.handles ?? []).forEach(({ pivot, openAngle }, index) => {
            pivot.rotation.x = THREE.MathUtils.lerp(
                transition.fromHandles[index], this.isInside ? openAngle : 0, amount,
            );
        });
        if (progress === 1) {
            this._transitionDestination = {
                camera: transition.toCamera.clone(),
                target: transition.toTarget.clone(),
            };
            if (this.bag.userData.flap) this.bag.userData.flap.rotation.x = transition.toFlap;
            this._transition = null;
            this.controls.enabled = this._active;
            if (!this.isInside) {
                this._exteriorView = null;
            }
        }
    }

    _finishTransition() {
        if (!this._transition) return;
        // Finish with damping off so OrbitControls cannot add a residual pose
        // after the camera/target have reached their exact destinations.
        const damping = this.controls.enableDamping;
        this.controls.enableDamping = false;
        this._advanceTransition(this._viewDuration);
        this.controls.update();
        if (this._transitionDestination) {
            this.camera.position.copy(this._transitionDestination.camera);
            this.controls.target.copy(this._transitionDestination.target);
        }
        this.controls.enableDamping = damping;
    }

    /**
     * Orbit the camera by the given deltas (radians) around the target.
     * Used by keyboard controls in the UI; counts as user interaction.
     */
    rotate(horizontalRadians, verticalRadians) {
        if (this._disposed || this._contextLost) return;
        this._lastInteraction = performance.now();
        this._finishTransition();
        this._clearInertia();

        const offset = this._rotateOffset ??= new THREE.Vector3();
        const spherical = this._rotateSpherical ??= new THREE.Spherical();

        offset.copy(this.camera.position).sub(this.controls.target);
        spherical.setFromVector3(offset);
        spherical.theta -= horizontalRadians;
        spherical.phi = THREE.MathUtils.clamp(
            spherical.phi - verticalRadians,
            this.controls.minPolarAngle,
            this.controls.maxPolarAngle,
        );
        offset.setFromSpherical(spherical);
        this.camera.position.copy(this.controls.target).add(offset);
        this.camera.lookAt(this.controls.target);
    }

    /**
     * Master switch for idle auto-rotation. Auto-rotation still only starts
     * after the idle delay and never runs under prefers-reduced-motion.
     */
    setAutoRotate(enabled) {
        this._autoRotateEnabled = enabled === true;
    }

    /**
     * Suspend/resume rendering (hidden Photos view, closed dialog).
     * Page visibility is handled independently by the viewer.
     */
    setActive(active) {
        this._active = active === true;
        this.controls.enabled = this._active && !this._transition;
        if (this._active) this._lastInteraction = performance.now();
        this._updateLoopState();
    }

    /** Restore the current mode's framing; Reset inside does not exit inspection. */
    reset() {
        if (this._disposed || !this._initialCameraPosition) return;
        this._finishTransition();
        this._clearInertia();
        this.camera.position.copy(this.isInside ? this._insidePosition() : this._initialCameraPosition);
        this.controls.target.copy(this.isInside ? this._inspectionTarget : this._initialTarget);
        this._lastInteraction = performance.now();
        this.controls.update();
    }

    _resize() {
        if (this._disposed) return;
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;
        if (width === 0 || height === 0) return; // hidden (e.g. closed dialog)
        this.renderer.setSize(width, height, false);
        const aspect = width / height;
        if (aspect !== this.camera.aspect && this._fitDistance && this.controls) {
            this._finishTransition();
            const verticalFov = THREE.MathUtils.degToRad(this.camera.fov);
            const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * aspect);
            const distance = (this._frameRadius / Math.sin(Math.min(verticalFov, horizontalFov) / 2)) * 1.12;
            const scale = distance / this._fitDistance;
            // Preserve orbit/zoom while fitting the new inline or fullscreen shape.
            this.camera.position.sub(this.controls.target).multiplyScalar(scale).add(this.controls.target);
            this._initialCameraPosition.sub(this._initialTarget).multiplyScalar(scale).add(this._initialTarget);
            this._fitDistance = distance;
            if (this._exteriorView) {
                this._exteriorView.camera.sub(this._exteriorView.target)
                    .multiplyScalar(scale).add(this._exteriorView.target);
            }
            this.camera.far = distance * 20;
        }
        this.camera.aspect = aspect;
        this.camera.updateProjectionMatrix();
        if (this.isInside && this.controls) {
            this.controls.maxDistance = this._insideDistance() * 1.8;
        }
    }

    /** Release everything; idempotent, also wired to pagehide. */
    dispose() {
        if (this._disposed) return;
        this._disposed = true;

        this.renderer.setAnimationLoop(null);
        this._loopRunning = false;

        this._resizeObserver?.disconnect();
        this.controls.removeEventListener('start', this._onControlStart);
        this.controls.removeEventListener('end', this._onControlEnd);
        this.controls.dispose();
        document.removeEventListener('visibilitychange', this._onVisibility);
        this._motionQuery?.removeEventListener?.('change', this._onMotionChange);
        const canvas = this.renderer.domElement;
        canvas.removeEventListener('webglcontextlost', this._onContextLost);
        canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
        window.removeEventListener('pagehide', this._onPageHide);

        this.scene.environment = null;
        this._environmentMap?.dispose();

        disposeObject(this.scene);
        this.scene.clear();

        this.renderer.dispose();
        canvas.remove();
    }
}

function disposeObject(root) {
    const textures = new Set();
    const materials = new Set();
    root.traverse(node => {
        node.geometry?.dispose();
        for (const material of [].concat(node.material ?? [])) materials.add(material);
    });
    for (const material of materials) {
        for (const value of Object.values(material)) {
            if (value?.isTexture) textures.add(value);
        }
        material.dispose();
    }
    for (const texture of textures) {
        texture.dispose();
        texture.source.data?.close?.();
    }
}
