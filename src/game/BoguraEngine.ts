import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { solveTwoBoneIK, stepSpringDamper } from './kinematics';
import { updateChunkVisibility } from './chunks';
import { VelocityMotionBlurShader } from './shaders';
import {
  BUS_ROUTE_STOPS,
  CNG_ROUTE_STOPS,
  CROPS,
  INITIAL_VEHICLE_SPAWNS,
  ITEM_LABELS_BN,
  PROPERTIES,
  TRUCK_FREIGHT_JOBS,
  VEHICLES,
  VICTORY_NET_WORTH,
} from './config';
import {
  buyDoiBox,
  buyProperty,
  buyVehicle,
  calculateNetWorth,
  calculatePassiveIncome,
  createDefaultSave,
  getRankBn,
  harvestPlot,
  loadSaveFromStorage,
  persistSaveToStorage,
  plantPlot,
  sellAllInventory,
  sellSingleItem,
  tickPlot,
  waterPlot,
} from './economy';
import { BoguraAudio } from './audio';
import {
  buildHumanRig,
  buildPlayerRig,
  buildPlotVisual,
  buildVehicleModel,
  type HumanPalette,
  type PlayerRig,
  type VehicleRig,
} from './models';
import { buildTextureLibrary, type TextureLibrary } from './textures';
import {
  buildBoguraWorld,
  type ChopTree,
  type WorldHandles,
} from './worldBuilder';
import type {
  ActiveMission,
  CameraMode,
  CropId,
  GameMode,
  HudPrompt,
  HudSnapshot,
  ItemId,
  MissionKind,
  PanelTab,
  SaveState,
  TimeOfDay,
  ToastMessage,
  VehicleType,
} from './types';
import {
  clampToWorld,
  formatTaka,
  getAreaNameBn,
  getVehicleCapsuleCircles,
  groundHeightAt,
  isInRiver,
  normalizeAngle,
  resolveCircleVsAabb,
  resolveCircleVsCircle,
  resolveVehicleVsVehicle,
} from './worldMath';

interface VehicleEntity {
  id: number;
  type: VehicleType;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  prevSpeed: number;
  steerAngle: number;
  pitch: number;
  pitchVel: number;
  roll: number;
  rollVel: number;
  rig: VehicleRig;
}

interface TrafficActor {
  type: VehicleType;
  mode: 'circle' | 'loop';
  angle: number;
  radius: number;
  angularSpeed: number;
  waypoints: Array<[number, number]>;
  wpIndex: number;
  moveSpeed: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  rig: VehicleRig;
}

interface PedestrianActor {
  rig: PlayerRig;
  waypoints: Array<[number, number]>;
  wpIndex: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  walkPhase: number;
}

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 96;
const _v3 = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export class BoguraEngine {
  private container: HTMLElement;
  private onHud: (snap: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: TextureLibrary;
  private world: WorldHandles;
  private audio = new BoguraAudio();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  private sunOffset = new THREE.Vector3(-72, 48, 56);

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private motionBlurPass: ShaderPass | null = null;

  private playerRig: PlayerRig;
  private vehicles: VehicleEntity[] = [];
  private traffic: TrafficActor[] = [];
  private pedestrians: PedestrianActor[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private mode: GameMode = 'title';
  private save: SaveState;
  private cameraMode: CameraMode = 'chase';
  private timeOfDay: TimeOfDay = 'golden';
  private panelOpen = false;
  private panelTab: PanelTab = 'missions';

  // Player state (spawns south of Satmatha Circle facing the clock tower)
  private px = 0;
  private py = 0;
  private pz = 38;
  private pyaw = Math.PI;
  private pvy = 0;
  private onGround = true;
  private walkPhase = 0;
  private chopAnimTimer = 0;
  private activeVehicle: VehicleEntity | null = null;
  private nearbyVehicle: VehicleEntity | null = null;

  // Camera spring/damping, orbit offset & shake
  private camPos = new THREE.Vector3(0, 12, 56);
  private camLook = new THREE.Vector3(0, 3, 0);
  private camYawOffset = 0;
  private camPitchOffset = 0;
  private trauma = 0;
  private hitstopTimer = 0;
  private elapsed = 0;
  private titleOrbitAngle = 0.6;
  private passiveTimer = 0;
  private hudEmitTimer = 0;
  private nextVehicleId = 1;
  private nextToastId = 1;
  private toast: ToastMessage | null = null;
  private toastTimer = 0;
  private prompt: HudPrompt | null = null;
  private activeMission: ActiveMission | null = null;
  private activeTruckJobIdx = 0;
  private truckStayTimer = 0;
  private plotVisualVersions: number[] = [];

  // Input state + smoothed analog axes
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private smoothMoveX = 0;
  private smoothMoveY = 0;
  private virtualSprint = false;
  private virtualBrake = false;
  private virtualInteractPending = false;
  private virtualVehiclePending = false;
  private virtualJumpPending = false;
  private virtualHornPending = false;

  private frameId = 0;
  private disposed = false;
  private lastTs = 0;

  constructor(container: HTMLElement, onHud: (snap: HudSnapshot) => void, autostart: boolean) {
    this.container = container;
    this.onHud = onHud;
    this.save = loadSaveFromStorage();

    // Detect software WebGL strictly for rendering cost (never alters scene content!)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xe2d4bc, 0.0012);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x9fcbe8);

    // Environment reflection probe for crisp glass & metallic vehicle highlights
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.4, 920);
    this.camera.position.copy(this.camPos);

    this.hemiLight = new THREE.HemisphereLight(0x8ec4eb, 0x455830, 0.56);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe7ba, 2.08);
    this.sunLight.position.set(60, 82, 48);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 230;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = 2.6;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7cb0db, 0.36);
    this.rimLight.position.set(-50, 35, -60);
    this.scene.add(this.rimLight);

    this.textures = buildTextureLibrary(this.renderer);
    this.world = buildBoguraWorld(this.scene, this.textures, this.save.ownedProperties);

    // Player rig
    this.playerRig = buildPlayerRig(this.textures.shadowDisc);
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.y = this.pyaw;
    this.scene.add(this.playerRig.group);

    // Initial drivable vehicles across Bogura
    for (const sp of INITIAL_VEHICLE_SPAWNS) {
      const busVar = sp.type === 'hanif_bus' ? 'hanif' : sp.type === 'bus' ? 'local' : undefined;
      this.spawnVehicle(sp.type, sp.x, sp.z, sp.yaw, busVar);
    }

    // Living Bangladeshi Road Traffic: Satmatha circle + Bogura Ring & Highway Hino AK 1J Buses, Trucks, CNGs & Rickshaws
    this.spawnTrafficActors();

    // Living Bangladeshi Pedestrians along Bogura sidewalks
    this.spawnPedestrians();

    // Zero-GC Pooled Particle Ring Buffer
    const pGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    this.plotVisualVersions = this.world.plots.map(() => -1);
    this.syncPlotVisuals(true);

    this.applyTimeOfDay(this.timeOfDay);

    if (!this.isSoftwareGl) {
      // Crisp non-washed post-processing stack: very subtle bloom glint + motion blur + ACES OutputPass
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.06, 0.18, 0.98);
      this.composer.addPass(this.bloomPass);
      this.motionBlurPass = new ShaderPass(VelocityMotionBlurShader);
      this.composer.addPass(this.motionBlurPass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    if (autostart) {
      this.startGame();
    } else {
      this.setMode('title');
      this.emitHud();
    }

    this.lastTs = performance.now();
    this.scheduleNextTick();
  }

  private spawnTrafficActors(): void {
    const circleTraffic: Array<{
      type: VehicleType;
      radius: number;
      angle: number;
      angularSpeed: number;
      busVariant?: 'hanif' | 'sr' | 'local';
    }> = [
      { type: 'rickshaw', radius: 14.2, angle: 0.2, angularSpeed: 0.24 },
      { type: 'cng', radius: 15.6, angle: 1.8, angularSpeed: 0.44 },
      { type: 'easybike', radius: 14.5, angle: 3.3, angularSpeed: 0.34 },
      { type: 'bus', radius: 16.4, angle: 4.9, angularSpeed: 0.26, busVariant: 'local' },
    ];
    for (const c of circleTraffic) {
      const rig = buildVehicleModel(c.type, this.textures.shadowDisc, c.busVariant);
      const x = Math.sin(c.angle) * c.radius;
      const z = Math.cos(c.angle) * c.radius;
      rig.group.position.set(x, 0.05, z);
      rig.group.rotation.y = c.angle + Math.PI / 2;
      this.scene.add(rig.group);
      this.traffic.push({
        type: c.type,
        mode: 'circle',
        angle: c.angle,
        radius: c.radius,
        angularSpeed: c.angularSpeed,
        waypoints: [],
        wpIndex: 0,
        moveSpeed: 0,
        x,
        y: 0.05,
        z,
        yaw: c.angle + Math.PI / 2,
        rig,
      });
    }

    // Highway & City Loop Routes (strictly along paved Bogura road corridors)
    const outerRingCW: Array<[number, number]> = [
      [-202, -247],
      [265, -247],
      [265, 217],
      [-202, 217],
    ];
    const outerRingCCW: Array<[number, number]> = [
      [-208, 223],
      [271, 223],
      [271, -253],
      [-208, -253],
    ];
    const centralCrossLoop: Array<[number, number]> = [
      [-202, -18],
      [-28, -18],
      [-20, 22],
      [-202, 42],
    ];
    const eastBridgeLoop: Array<[number, number]> = [
      [26, -12],
      [265, -12],
      [265, 217],
      [6, 217],
      [6, 26],
      [26, 4],
    ];
    const n5NorthLoop: Array<[number, number]> = [
      [3.6, -28],
      [3.6, -320],
      [-3.6, -320],
      [-3.6, -28],
    ];
    const n5SouthLoop: Array<[number, number]> = [
      [-3.6, 28],
      [-3.6, 355],
      [3.6, 355],
      [3.6, 28],
    ];

    const loopConfigs: Array<{
      type: VehicleType;
      busVariant?: 'hanif' | 'sr' | 'local';
      waypoints: Array<[number, number]>;
      startWp: number;
      moveSpeed: number;
    }> = [
      { type: 'hanif_bus', busVariant: 'hanif', waypoints: outerRingCW, startWp: 0, moveSpeed: 13.5 },
      { type: 'hanif_bus', busVariant: 'hanif', waypoints: n5SouthLoop, startWp: 1, moveSpeed: 14.0 },
      { type: 'bus', busVariant: 'sr', waypoints: n5NorthLoop, startWp: 0, moveSpeed: 13.0 },
      { type: 'bus', busVariant: 'local', waypoints: eastBridgeLoop, startWp: 0, moveSpeed: 11.5 },
      { type: 'truck', waypoints: outerRingCCW, startWp: 1, moveSpeed: 11.0 },
      { type: 'truck', waypoints: outerRingCW, startWp: 2, moveSpeed: 10.5 },
      { type: 'cng', waypoints: centralCrossLoop, startWp: 1, moveSpeed: 9.5 },
      { type: 'rickshaw', waypoints: eastBridgeLoop, startWp: 4, moveSpeed: 5.2 },
      { type: 'car', waypoints: outerRingCCW, startWp: 3, moveSpeed: 14.5 },
    ];

    for (const lc of loopConfigs) {
      const rig = buildVehicleModel(lc.type, this.textures.shadowDisc, lc.busVariant);
      const [sx, sz] = lc.waypoints[lc.startWp];
      const [nx, nz] = lc.waypoints[(lc.startWp + 1) % lc.waypoints.length];
      const yaw = Math.atan2(nx - sx, nz - sz);
      const sy = groundHeightAt(sx, sz);
      rig.group.position.set(sx, sy, sz);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);
      this.traffic.push({
        type: lc.type,
        mode: 'loop',
        angle: 0,
        radius: 0,
        angularSpeed: 0,
        waypoints: lc.waypoints,
        wpIndex: (lc.startWp + 1) % lc.waypoints.length,
        moveSpeed: lc.moveSpeed,
        x: sx,
        y: sy,
        z: sz,
        yaw,
        rig,
      });
    }
  }

  private spawnPedestrians(): void {
    const palettes: HumanPalette[] = [
      { skin: 0xb97f56, shirt: 0xf4f0e6, pants: 0x263238, hair: 0x181310, shoe: 0x3b281c, hasCap: true, capColor: 0xfaf6ec },
      { skin: 0x9f6b47, shirt: 0x1e6b9e, pants: 0x1d252e, hair: 0x15110e, shoe: 0x2c2017 },
      { skin: 0xc28a61, shirt: 0xd68910, pants: 0x2c353d, hair: 0x1f1916, shoe: 0x422d1e },
      { skin: 0xab734c, shirt: 0x157347, pants: 0x232b32, hair: 0x14100d, shoe: 0x332216 },
      { skin: 0x8f5b3a, shirt: 0x8c2d35, pants: 0x1f262d, hair: 0x161210, shoe: 0x2b1e14, hasCap: true, capColor: 0x2e4a38 },
      { skin: 0xb77c52, shirt: 0xe6d7b8, pants: 0x333c44, hair: 0x1a1512, shoe: 0x3b281c },
    ];

    const patrols: Array<Array<[number, number]>> = [
      // Satmatha sidewalks
      [[-20, -24], [-20, 22], [20, 22], [20, -24]],
      [[22, 20], [-22, 20], [-22, -20], [22, -20]],
      // Edward Park promenade
      [[38, -22], [58, -22], [58, -10], [38, -10]],
      // Jaleshwaritala & Doi Ghar walkway
      [[64, 58], [88, 58], [88, 78], [64, 78]],
      [[84, 62], [68, 62], [68, 86], [84, 86]],
      // Rajabazar & Railway Station
      [[58, 128], [78, 128], [78, 152], [58, 152]],
      [[56, 156], [56, 134], [74, 134]],
      // Azizul Haque College
      [[-176, -80], [-148, -80], [-148, -64], [-176, -64]],
      // Charmatha Bus Terminal
      [[-230, 42], [-192, 42], [-192, 62], [-230, 62]],
      [[-198, 58], [-224, 58], [-224, 46]],
      // Upashahar & Stadium
      [[252, 154], [278, 154], [278, 178], [252, 178]],
      [[22, 226], [62, 226], [62, 240]],
      // Shivganj Farm
      [[-310, -152], [-282, -152], [-282, -178], [-310, -178]],
    ];

    for (let i = 0; i < patrols.length; i++) {
      const wp = patrols[i];
      const pal = palettes[i % palettes.length];
      const rig = buildHumanRig(this.textures.shadowDisc, pal, false);
      const [sx, sz] = wp[0];
      const [nx, nz] = wp[1];
      const sy = groundHeightAt(sx, sz);
      const yaw = Math.atan2(nx - sx, nz - sz);
      rig.group.position.set(sx, sy, sz);
      rig.group.rotation.y = yaw;
      this.scene.add(rig.group);
      this.pedestrians.push({
        rig,
        waypoints: wp,
        wpIndex: 1,
        x: sx,
        y: sy,
        z: sz,
        yaw,
        speed: 1.7 + (i % 4) * 0.28,
        walkPhase: i * 1.1,
      });
    }
  }

  private setMode(m: GameMode): void {
    this.mode = m;
    document.body.dataset.state = m;
    if (m !== 'playing') {
      this.keys.clear();
      this.justPressed.clear();
      this.audio.updateEngine(false, 0);
    }
    this.emitHud();
  }

  public startGame(): void {
    this.audio.unlock();
    if (this.mode === 'title' || this.mode === 'gameover') {
      this.panelOpen = false;
      this.setMode('playing');
      this.camPos.set(this.px, this.py + 5.8, this.pz + 11.2);
      this.camLook.set(this.px, this.py + 2.2, this.pz - 12);
      this.pushToast('স্বাগতম বগুড়ায়! গাড়ি চালাতে F, গাছ কাটতে ও বাগানে কাজ করতে E চাপুন।', 'gold');
    } else if (this.mode === 'paused') {
      this.setMode('playing');
    }
  }

  public togglePause(): void {
    if (this.mode === 'playing') {
      if (this.panelOpen) {
        this.panelOpen = false;
        this.emitHud();
        return;
      }
      this.setMode('paused');
    } else if (this.mode === 'paused') {
      this.setMode('playing');
    }
  }

  public returnToTitle(): void {
    this.panelOpen = false;
    this.setMode('title');
  }

  public continueAfterVictory(): void {
    this.save.victoryShown = true;
    persistSaveToStorage(this.save);
    this.setMode('playing');
  }

  public resetProgress(): void {
    this.save = createDefaultSave();
    persistSaveToStorage(this.save);
    this.activeMission = null;
    this.world.missionBeacon.visible = false;
    for (const v of this.vehicles) {
      if (v.rig.cargoGroup) v.rig.cargoGroup.visible = false;
    }
    if (this.activeVehicle) this.exitVehicle();
    this.px = 0;
    this.py = 0;
    this.pz = 38;
    this.pyaw = Math.PI;
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.y = this.pyaw;
    for (const p of PROPERTIES) {
      this.world.refreshPropertyVisual(p.id, false);
    }
    this.panelOpen = false;
    this.setMode('playing');
    this.pushToast('নতুন যাত্রা শুরু হয়েছে!', 'info');
  }

  public setPanelOpen(open: boolean, tab?: PanelTab): void {
    if (this.mode !== 'playing') return;
    this.panelOpen = open;
    if (tab) this.panelTab = tab;
    if (open) {
      this.keys.clear();
    }
    this.emitHud();
  }

  public togglePanel(tab?: PanelTab): void {
    if (this.mode !== 'playing') return;
    if (this.panelOpen && (!tab || this.panelTab === tab)) {
      this.panelOpen = false;
    } else {
      this.panelOpen = true;
      if (tab) this.panelTab = tab;
      this.keys.clear();
    }
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitHud();
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'wide', 'overhead'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.emitHud();
  }

  public setTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    this.applyTimeOfDay(tod);
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.toggleMute();
    this.emitHud();
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  public setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  public setVirtualBrake(active: boolean): void {
    this.virtualBrake = active;
  }

  public triggerInteract(): void {
    this.audio.unlock();
    this.virtualInteractPending = true;
  }

  public triggerVehicleToggle(): void {
    this.audio.unlock();
    this.virtualVehiclePending = true;
  }

  public triggerJump(): void {
    this.audio.unlock();
    this.virtualJumpPending = true;
  }

  public triggerHorn(): void {
    this.audio.unlock();
    this.virtualHornPending = true;
  }

  public orbitCameraBy(dx: number, dy: number): void {
    this.camYawOffset -= dx * 0.0055;
    this.camPitchOffset = Math.max(-0.22, Math.min(0.45, this.camPitchOffset + dy * 0.004));
  }

  public selectCrop(cropId: CropId): void {
    this.save.selectedCrop = cropId;
    persistSaveToStorage(this.save);
    this.pushToast(`নির্বাচিত চারা: ${CROPS[cropId].nameBn}`, 'green');
    this.emitHud();
  }

  public handleSellAll(): void {
    this.audio.unlock();
    const { next, earned, itemsSold } = sellAllInventory(this.save);
    if (itemsSold === 0) {
      this.pushToast('বিক্রি করার মতো কোনো পণ্য নেই।', 'warn');
      return;
    }
    this.save = next;
    persistSaveToStorage(this.save);
    this.audio.playCash();
    this.pushToast(`${itemsSold}টি পণ্য বিক্রি হয়েছে! আয়: ${formatTaka(earned)}`, 'gold');
    this.checkVictory();
    this.emitHud();
  }

  public handleSellSingle(item: ItemId): void {
    this.audio.unlock();
    const { next, earned } = sellSingleItem(this.save, item);
    if (earned === 0) return;
    this.save = next;
    persistSaveToStorage(this.save);
    this.audio.playCash();
    this.pushToast(`${ITEM_LABELS_BN[item]} বিক্রি: +${formatTaka(earned)}`, 'gold');
    this.checkVictory();
    this.emitHud();
  }

  public handleBuyDoi(): void {
    this.audio.unlock();
    const res = buyDoiBox(this.save);
    if (!res.ok) {
      this.pushToast(res.reason || 'কেনা যায়নি', 'warn');
      return;
    }
    this.save = res.next;
    persistSaveToStorage(this.save);
    this.audio.playCash();
    this.pushToast('১ হাড়ি বগুড়ার দই কেনা হয়েছে! বাজারে বিক্রি করুন ৳৯০০।', 'green');
    this.emitHud();
  }

  public handleBuyVehicle(type: VehicleType): void {
    this.audio.unlock();
    const res = buyVehicle(this.save, type);
    if (!res.ok) {
      this.pushToast(res.reason || 'কেনা যায়নি', 'warn');
      return;
    }
    this.save = res.next;
    persistSaveToStorage(this.save);
    this.audio.playMissionComplete();
    this.spawnOwnedVehicleNearPlayer(type);
    this.pushToast(`নতুন ${VEHICLES[type].nameBn} আপনার গ্যারেজে যোগ হয়েছে!`, 'gold');
    this.checkVictory();
    this.emitHud();
  }

  public spawnOwnedVehicleNearPlayer(type: VehicleType): void {
    if (!this.save.ownedVehicles.includes(type)) return;
    if (this.activeVehicle) this.exitVehicle();
    const angle = this.pyaw;
    const sx = this.px + Math.sin(angle) * 6.2;
    const sz = this.pz + Math.cos(angle) * 6.2;
    const clamped = clampToWorld(sx, sz, 16);
    const existing = this.vehicles.find((v) => v.type === type);
    if (existing) {
      existing.x = clamped.x;
      existing.z = clamped.z;
      existing.y = groundHeightAt(clamped.x, clamped.z);
      existing.yaw = angle;
      existing.speed = 0;
      existing.rig.group.position.set(existing.x, existing.y, existing.z);
      existing.rig.group.rotation.y = existing.yaw;
    } else {
      const busVar = type === 'hanif_bus' ? 'hanif' : type === 'bus' ? 'local' : undefined;
      this.spawnVehicle(type, clamped.x, clamped.z, angle, busVar);
    }
    this.panelOpen = false;
    this.pushToast(`${VEHICLES[type].nameBn} সামনে প্রস্তুত! উঠতে F চাপুন।`, 'info');
    this.emitHud();
  }

  public handleBuyProperty(propertyId: string): void {
    this.audio.unlock();
    const res = buyProperty(this.save, propertyId);
    if (!res.ok) {
      this.pushToast(res.reason || 'কেনা যায়নি', 'warn');
      return;
    }
    this.save = res.next;
    persistSaveToStorage(this.save);
    this.world.refreshPropertyVisual(propertyId, true);
    this.audio.playMissionComplete();
    const p = PROPERTIES.find((x) => x.id === propertyId);
    this.pushToast(`অভিনন্দন! ${p?.nameBn ?? 'বাড়ি'} এখন আপনার।`, 'gold');
    this.checkVictory();
    this.emitHud();
  }

  public teleportTo(x: number, z: number, labelBn: string): void {
    if (this.activeVehicle) this.exitVehicle();
    // Ensure safe landing position free of building boxes
    let tx = x;
    let tz = z;
    for (const box of this.world.obstacleBoxes) {
      const res = resolveCircleVsAabb(tx, tz, 1.4, box);
      if (res.hit) {
        tx = res.x;
        tz = res.z;
      }
    }
    this.px = tx;
    this.pz = tz;
    this.py = groundHeightAt(tx, tz);
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.camPos.set(tx, this.py + 8, tz + 14);
    this.panelOpen = false;
    this.pushToast(`পৌঁছেছেন: ${labelBn}`, 'info');
    this.emitHud();
  }

  public startMission(kind: MissionKind): void {
    this.audio.unlock();
    this.truckStayTimer = 0;

    if (kind === 'bus') {
      const stop = BUS_ROUTE_STOPS[0];
      this.activeMission = {
        id: 'bus_' + Date.now(),
        kind: 'bus',
        titleBn: 'হানিফ / বগুড়া বাস রুট',
        objectiveBn: `বাস নিয়ে "${stop.nameBn}" স্টপেজে যান`,
        reward: 3200,
        targetX: stop.x,
        targetZ: stop.z,
        stopsRemaining: BUS_ROUTE_STOPS.length,
        totalStops: BUS_ROUTE_STOPS.length,
        requiredVehicle: ['bus', 'hanif_bus'],
      };
      this.ensureVehicleNearby('hanif_bus');
    } else if (kind === 'truck') {
      const job = TRUCK_FREIGHT_JOBS[this.activeTruckJobIdx % TRUCK_FREIGHT_JOBS.length];
      this.activeTruckJobIdx++;
      for (const v of this.vehicles) {
        if (v.type === 'truck' && v.rig.cargoGroup) v.rig.cargoGroup.visible = false;
      }
      this.activeMission = {
        id: 'truck_' + Date.now(),
        kind: 'truck',
        titleBn: `ট্রাক: ${job.cargoNameBn}`,
        objectiveBn: `ট্রাক নিয়ে "${job.pickupNameBn}" থেকে মালামাল লোড করুন`,
        reward: job.reward,
        targetX: job.pickupX,
        targetZ: job.pickupZ,
        stopsRemaining: 2,
        totalStops: 2,
        requiredVehicle: ['truck'],
        phase: 'pickup',
        cargoNameBn: job.cargoNameBn,
      };
      this.ensureVehicleNearby('truck');
    } else if (kind === 'cng') {
      const stop = CNG_ROUTE_STOPS[Math.floor(Math.random() * CNG_ROUTE_STOPS.length)];
      this.activeMission = {
        id: 'cng_' + Date.now(),
        kind: 'cng',
        titleBn: 'সিএনজি ও রিকশা রাইড',
        objectiveBn: `যাত্রীকে "${stop.nameBn}"-এ নামিয়ে দিন`,
        reward: 950,
        targetX: stop.x,
        targetZ: stop.z,
        stopsRemaining: 2,
        totalStops: 2,
        requiredVehicle: ['cng', 'rickshaw', 'easybike', 'car', 'suv'],
      };
    } else if (kind === 'wood') {
      this.activeMission = {
        id: 'wood_' + Date.now(),
        kind: 'wood',
        titleBn: 'বনভূমির কাঠ সংগ্রহ',
        objectiveBn: 'যেকোনো গাছের পাশে গিয়ে E চেপে ৩টি গাছ কাটুন',
        reward: 1800,
        targetX: 28,
        targetZ: -22,
        stopsRemaining: 3,
        totalStops: 3,
      };
    } else {
      this.activeMission = {
        id: 'harvest_' + Date.now(),
        kind: 'harvest',
        titleBn: 'বাগানের ফসল তোলা',
        objectiveBn: 'শিবগঞ্জ খামারে গিয়ে E চেপে ৩ বার ফসল/চারা কাজ করুন',
        reward: 1500,
        targetX: -296,
        targetZ: -165,
        stopsRemaining: 3,
        totalStops: 3,
      };
    }
    this.updateBeaconPosition();
    this.panelOpen = false;
    this.pushToast(`নতুন মিশন শুরু: ${this.activeMission.titleBn}`, 'gold');
    this.emitHud();
  }

  public cancelMission(): void {
    this.activeMission = null;
    this.world.missionBeacon.visible = false;
    for (const v of this.vehicles) {
      if (v.rig.cargoGroup) v.rig.cargoGroup.visible = false;
    }
    this.emitHud();
  }

  private ensureVehicleNearby(type: VehicleType): void {
    if (this.activeVehicle && (this.activeVehicle.type === type || (type === 'hanif_bus' && this.activeVehicle.type === 'bus'))) {
      return;
    }
    let candidate = this.vehicles.find((v) => v.type === type);
    const sx = this.px + Math.sin(this.pyaw + 0.55) * 5.2;
    const sz = this.pz + Math.cos(this.pyaw + 0.55) * 5.2;
    const clamped = clampToWorld(sx, sz, 18);
    if (!candidate) {
      const busVar = type === 'hanif_bus' ? 'hanif' : type === 'bus' ? 'local' : undefined;
      candidate = this.spawnVehicle(type, clamped.x, clamped.z, this.pyaw, busVar);
    } else if (Math.hypot(candidate.x - this.px, candidate.z - this.pz) > 12) {
      candidate.x = clamped.x;
      candidate.z = clamped.z;
      candidate.y = groundHeightAt(clamped.x, clamped.z);
      candidate.yaw = this.pyaw;
      candidate.speed = 0;
      candidate.rig.group.position.set(candidate.x, candidate.y, candidate.z);
      candidate.rig.group.rotation.y = candidate.yaw;
    }
  }

  private applyTimeOfDay(tod: TimeOfDay): void {
    const sky = this.world.skyUniforms;
    const clouds = this.world.cloudUniforms;
    const water = this.world.waterUniforms;

    if (tod === 'morning') {
      this.sunLight.color.setHex(0xfff1d6);
      this.sunLight.intensity = 1.95;
      this.sunOffset.set(70, 56, 20);
      this.hemiLight.color.setHex(0x9bd2f5);
      this.hemiLight.groundColor.setHex(0x455c32);
      this.hemiLight.intensity = 0.58;
      this.scene.background = new THREE.Color(0xaed6f2);
      this.fog.color.setHex(0xdce8eb);
      this.fog.density = 0.0012;
      this.world.streetLights.emissiveIntensity = 0.12;
      sky.uZenithColor.value.setHex(0x1e60b5);
      sky.uMidColor.value.setHex(0x68addf);
      sky.uHorizonColor.value.setHex(0xdce8eb);
      sky.uSunColor.value.setHex(0xfff1c9);
      sky.uMieStrength.value = 0.45;
      clouds.uCloudTint.value.setHex(0xffffff);
      clouds.uShadowTint.value.setHex(0x8fa8bf);
      clouds.uSunColor.value.setHex(0xfff0c4);
      water.uSkyColor.value.setHex(0x8cc2eb);
    } else if (tod === 'noon') {
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 2.2;
      this.sunOffset.set(25, 98, 35);
      this.hemiLight.color.setHex(0x8ecbf5);
      this.hemiLight.groundColor.setHex(0x485e32);
      this.hemiLight.intensity = 0.62;
      this.scene.background = new THREE.Color(0x8ac4f0);
      this.fog.color.setHex(0xcce4f5);
      this.fog.density = 0.001;
      this.world.streetLights.emissiveIntensity = 0.0;
      sky.uZenithColor.value.setHex(0x1450a3);
      sky.uMidColor.value.setHex(0x549ee0);
      sky.uHorizonColor.value.setHex(0xcce4f5);
      sky.uSunColor.value.setHex(0xffffff);
      sky.uMieStrength.value = 0.32;
      clouds.uCloudTint.value.setHex(0xffffff);
      clouds.uShadowTint.value.setHex(0x7fa0ba);
      clouds.uSunColor.value.setHex(0xffffff);
      water.uSkyColor.value.setHex(0x79bceb);
    } else if (tod === 'golden') {
      this.sunLight.color.setHex(0xffe1a8);
      this.sunLight.intensity = 2.08;
      this.sunOffset.set(-72, 46, 54);
      this.hemiLight.color.setHex(0x8ec4eb);
      this.hemiLight.groundColor.setHex(0x46572f);
      this.hemiLight.intensity = 0.56;
      this.scene.background = new THREE.Color(0x9ec9e6);
      this.fog.color.setHex(0xe2d4bc);
      this.fog.density = 0.0012;
      this.world.streetLights.emissiveIntensity = 0.4;
      sky.uZenithColor.value.setHex(0x1f5ca8);
      sky.uMidColor.value.setHex(0x6baae0);
      sky.uHorizonColor.value.setHex(0xe6d6bc);
      sky.uSunColor.value.setHex(0xfff0c9);
      sky.uMieStrength.value = 0.42;
      clouds.uCloudTint.value.setHex(0xfffaf0);
      clouds.uShadowTint.value.setHex(0x89a1b8);
      clouds.uSunColor.value.setHex(0xffe3a8);
      water.uSkyColor.value.setHex(0x95c2d9);
    } else {
      this.sunLight.color.setHex(0xf29f6d);
      this.sunLight.intensity = 1.15;
      this.sunOffset.set(-85, 24, -45);
      this.hemiLight.color.setHex(0x4c628a);
      this.hemiLight.groundColor.setHex(0x283022);
      this.hemiLight.intensity = 0.48;
      this.scene.background = new THREE.Color(0x25334a);
      this.fog.color.setHex(0x323b52);
      this.fog.density = 0.002;
      this.world.streetLights.emissiveIntensity = 1.65;
      sky.uZenithColor.value.setHex(0x121e38);
      sky.uMidColor.value.setHex(0x2b3e66);
      sky.uHorizonColor.value.setHex(0xb86646);
      sky.uSunColor.value.setHex(0xffaa6b);
      sky.uMieStrength.value = 0.72;
      clouds.uCloudTint.value.setHex(0xd49c85);
      clouds.uShadowTint.value.setHex(0x2c3650);
      clouds.uSunColor.value.setHex(0xff9f5c);
      water.uSkyColor.value.setHex(0x3f4c66);
    }

    const dir = _v3.copy(this.sunOffset).normalize();
    this.world.sunDirUniform.value.copy(dir);
    sky.uSunDir.value.copy(dir);
    clouds.uSunDir.value.copy(dir);
    water.uSunDir.value.copy(dir);
    water.uSunColor.value.copy(this.sunLight.color);
    water.uFogColor.value.copy(this.fog.color);
    water.uFogDensity.value = this.fog.density;
    this.sunLight.position.set(this.px + this.sunOffset.x, this.sunOffset.y, this.pz + this.sunOffset.z);
  }

  private spawnVehicle(
    type: VehicleType,
    x: number,
    z: number,
    yaw: number,
    busVariant?: 'hanif' | 'sr' | 'local',
  ): VehicleEntity {
    const rig = buildVehicleModel(type, this.textures.shadowDisc, busVariant);
    const y = groundHeightAt(x, z);
    rig.group.position.set(x, y, z);
    rig.group.rotation.y = yaw;
    this.scene.add(rig.group);
    const ent: VehicleEntity = {
      id: this.nextVehicleId++,
      type,
      x,
      y,
      z,
      yaw,
      speed: 0,
      prevSpeed: 0,
      steerAngle: 0,
      pitch: 0,
      pitchVel: 0,
      roll: 0,
      rollVel: 0,
      rig,
    };
    this.vehicles.push(ent);
    return ent;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.clearInputs);
  }

  private clearInputs = (): void => {
    this.keys.clear();
    this.justPressed.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualBrake = false;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(w, h);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }

    if (this.mode === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      this.togglePause();
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.mode !== 'playing') return;

    if (code === 'Tab') {
      this.togglePanel('missions');
      return;
    }
    if (code === 'KeyC') {
      this.cycleCamera();
      return;
    }

    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private pushToast(text: string, tone: ToastMessage['tone'] = 'info'): void {
    this.toast = { id: this.nextToastId++, text, tone };
    this.toastTimer = 3.2;
    this.emitHud();
  }

  private checkVictory(): void {
    const nw = calculateNetWorth(this.save);
    if (!this.save.victoryShown && nw >= VICTORY_NET_WORTH) {
      this.save.victoryShown = true;
      persistSaveToStorage(this.save);
      this.audio.playMissionComplete();
      this.setMode('gameover');
    }
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count: number, speed = 5.2): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.42 + Math.random() * 0.35;
      slot.x = x + (Math.random() - 0.5) * 0.6;
      slot.y = y + Math.random() * 0.5;
      slot.z = z + (Math.random() - 0.5) * 0.6;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = 2.6 + Math.random() * 3.8;
      slot.vz = Math.sin(ang) * spd;
      slot.scale = 0.55 + Math.random() * 0.7;
      slot.color.setHex(colorHex);
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 12.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = 1 - p.life / p.maxLife;
      const sc = p.scale * ratio;
      _v3.set(p.x, p.y, p.z);
      _scale.setScalar(sc);
      _quat.setFromEuler(new THREE.Euler(p.life * 6, p.life * 5, 0));
      _mat4.compose(_v3, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private enterVehicle(v: VehicleEntity): void {
    this.activeVehicle = v;
    this.playerRig.group.visible = false;
    this.audio.playEnterVehicle();
    this.pushToast(`${VEHICLES[v.type].nameBn} চালু হয়েছে! Q চাপলে হর্ন, F চাপলে নামুন।`, 'info');
    if ((v.type === 'bus' || v.type === 'hanif_bus') && (!this.activeMission || this.activeMission.kind !== 'bus')) {
      this.startMission('bus');
    } else if (v.type === 'truck') {
      if (!this.activeMission || this.activeMission.kind !== 'truck') {
        this.startMission('truck');
      } else if (v.rig.cargoGroup) {
        v.rig.cargoGroup.visible = this.activeMission.phase === 'deliver';
      }
    }
    this.emitHud();
  }

  private exitVehicle(): void {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    this.activeVehicle = null;
    const sideAngle = v.yaw + Math.PI / 2;
    this.px = v.x + Math.sin(sideAngle) * (VEHICLES[v.type].width * 0.9 + 1.2);
    this.pz = v.z + Math.cos(sideAngle) * (VEHICLES[v.type].width * 0.9 + 1.2);
    this.py = groundHeightAt(this.px, this.pz);
    this.pyaw = v.yaw;
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.y = this.pyaw;
    this.playerRig.group.visible = true;
    this.audio.updateEngine(false, 0);
    this.audio.playEnterVehicle();
    this.emitHud();
  }

  private findNearestTree(maxDist: number): ChopTree | null {
    let best: ChopTree | null = null;
    let bestD = maxDist;
    for (const t of this.world.trees) {
      if (!t.alive) continue;
      const d = Math.hypot(this.px - t.x, this.pz - t.z);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  }

  private completeTruckCargoStep(): void {
    if (!this.activeMission || this.activeMission.kind !== 'truck' || !this.activeVehicle || this.activeVehicle.type !== 'truck') {
      return;
    }
    const v = this.activeVehicle;
    this.truckStayTimer = 0;

    if (this.activeMission.phase === 'pickup') {
      const jobIdx = (this.activeTruckJobIdx - 1 + TRUCK_FREIGHT_JOBS.length) % TRUCK_FREIGHT_JOBS.length;
      const job = TRUCK_FREIGHT_JOBS[jobIdx];
      if (v.rig.cargoGroup) v.rig.cargoGroup.visible = true;
      this.activeMission.phase = 'deliver';
      this.activeMission.stopsRemaining = 1;
      this.activeMission.targetX = job.dropX;
      this.activeMission.targetZ = job.dropZ;
      this.activeMission.objectiveBn = `"${job.dropNameBn}"-এ ${job.cargoNameBn} পৌঁছে দিন`;
      this.updateBeaconPosition();
      this.audio.playCash();
      this.spawnParticles(v.x, v.y + 2.2, v.z, 0xe6a93c, 18, 5.2);
      this.pushToast(`ট্রাকে ${job.cargoNameBn} লোড সম্পন্ন! এবার "${job.dropNameBn}"-এ নিয়ে যান।`, 'gold');
      this.emitHud();
    } else {
      if (v.rig.cargoGroup) v.rig.cargoGroup.visible = false;
      this.spawnParticles(v.x, v.y + 2.2, v.z, 0x52c46b, 22, 6.0);
      this.completeActiveMission();
    }
  }

  private handleInteract(): void {
    this.audio.unlock();

    // Allow loading/unloading cargo directly from inside the truck at freight depot!
    if (this.activeVehicle) {
      if (
        this.activeVehicle.type === 'truck' &&
        this.activeMission?.kind === 'truck' &&
        Math.hypot(this.px - this.activeMission.targetX, this.pz - this.activeMission.targetZ) < 13.5
      ) {
        this.completeTruckCargoStep();
      }
      return;
    }

    // 1. Rajabazar Kachabazar (68, 146)
    if (Math.hypot(this.px - 68, this.pz - 146) < 15) {
      this.setPanelOpen(true, 'market');
      return;
    }
    // 2. Jaleshwaritala Bogura Doi Ghar (76, 58)
    if (Math.hypot(this.px - 76, this.pz - 58) < 13) {
      this.handleBuyDoi();
      return;
    }
    // 3. Bogura Car Showroom (-58, -32)
    if (Math.hypot(this.px + 58, this.pz + 32) < 14) {
      this.setPanelOpen(true, 'showroom');
      return;
    }
    // 4. Charmatha Bus & Truck Terminal (-214, 42)
    if (Math.hypot(this.px + 214, this.pz - 42) < 18) {
      this.setPanelOpen(true, 'missions');
      return;
    }
    // 5. Property gates
    for (const prop of PROPERTIES) {
      if (Math.hypot(this.px - prop.x, this.pz - (prop.z + 8)) < 11) {
        this.setPanelOpen(true, 'properties');
        return;
      }
    }
    // 6. Garden Plots
    for (let i = 0; i < this.world.plots.length; i++) {
      const plot = this.world.plots[i];
      if (Math.hypot(this.px - plot.x, this.pz - plot.z) < 3.6) {
        if (plot.stage === 'empty') {
          const res = plantPlot(plot, this.save.selectedCrop, this.save.money);
          if (!res.ok) {
            this.pushToast(res.reason || 'লাগানো যায়নি', 'warn');
          } else {
            this.world.plots[i] = res.plot;
            this.save.money = res.money;
            persistSaveToStorage(this.save);
            this.audio.playPlant();
            this.spawnParticles(plot.x, 0.5, plot.z, 0x6b4b2c, 8, 2.8);
            this.pushToast(`${CROPS[this.save.selectedCrop].nameBn}-এর চারা লাগানো হয়েছে! পানি দিতে আবার E চাপুন।`, 'green');
            this.advanceHarvestMission();
          }
          this.syncPlotVisuals(false);
          this.emitHud();
          return;
        }
        if (plot.stage === 'planted') {
          const res = waterPlot(plot);
          if (res.ok) {
            this.world.plots[i] = res.plot;
            this.audio.playWater();
            this.spawnParticles(plot.x, 0.6, plot.z, 0x4db8ff, 12, 3.2);
            this.pushToast('পানি দেওয়া হয়েছে! ফসল দ্রুত বড় হচ্ছে।', 'info');
            this.advanceHarvestMission();
          }
          this.syncPlotVisuals(false);
          this.emitHud();
          return;
        }
        if (plot.stage === 'ripe') {
          const res = harvestPlot(plot);
          if (res.ok && res.cropId) {
            this.world.plots[i] = res.plot;
            this.save.inventory[res.cropId] = (this.save.inventory[res.cropId] || 0) + res.yieldCount;
            this.save.cropsHarvested += res.yieldCount;
            persistSaveToStorage(this.save);
            this.audio.playHarvest();
            this.spawnParticles(plot.x, 0.8, plot.z, CROPS[res.cropId].fruitColor, 16, 4.4);
            this.pushToast(`${res.yieldCount}টি ${CROPS[res.cropId].nameBn} সংগ্রহ হয়েছে! রাজাবাজারে বিক্রি করুন।`, 'gold');
            this.advanceHarvestMission();
          }
          this.syncPlotVisuals(false);
          this.emitHud();
          return;
        }
      }
    }
    // 7. Harvestable Trees
    const tree = this.findNearestTree(5.4);
    if (tree) {
      this.chopAnimTimer = 0.28;
      this.playerRig.axe.visible = true;
      tree.hp -= 1;
      tree.flashTimer = 0.1;
      this.hitstopTimer = 0.04;
      this.trauma = Math.min(1, this.trauma + 0.32);
      this.audio.playChop();
      this.spawnParticles(tree.x, 1.4, tree.z, 0x9c6d3e, 14, 5.2);

      if (tree.hp <= 0) {
        tree.alive = false;
        tree.respawnTimer = 45;
        tree.fallProgress = 0.01;
        this.audio.playTreeFall();
        this.trauma = Math.min(1, this.trauma + 0.55);
        this.spawnParticles(tree.x, 2.2, tree.z, 0x3b8a36, 22, 6.2);
        this.save.inventory.wood = (this.save.inventory.wood || 0) + 2;
        this.save.treesChopped += 1;
        persistSaveToStorage(this.save);
        this.pushToast('গাছ কাটা সম্পন্ন! +২ সেগুন কাঠ (বাজারে বিক্রি: ৳৭০০)', 'gold');
        if (this.activeMission && this.activeMission.kind === 'wood') {
          this.activeMission.stopsRemaining -= 1;
          if (this.activeMission.stopsRemaining <= 0) {
            this.completeActiveMission();
          }
        }
      } else {
        this.pushToast(`কুড়ালের আঘাত! (বাকি ${tree.hp} আঘাত)`, 'info');
      }
      this.emitHud();
    }
  }

  private advanceHarvestMission(): void {
    if (this.activeMission && this.activeMission.kind === 'harvest') {
      this.activeMission.stopsRemaining -= 1;
      if (this.activeMission.stopsRemaining <= 0) {
        this.completeActiveMission();
      }
    }
  }

  private completeActiveMission(): void {
    if (!this.activeMission) return;
    const reward = this.activeMission.reward;
    this.save.money += reward;
    this.save.totalEarned += reward;
    this.save.completedMissions += 1;
    persistSaveToStorage(this.save);
    this.audio.playMissionComplete();
    this.pushToast(`মিশন সম্পন্ন! পুরস্কার: ${formatTaka(reward)}`, 'gold');
    this.activeMission = null;
    this.world.missionBeacon.visible = false;
    this.checkVictory();
    this.emitHud();
  }

  private updateBeaconPosition(): void {
    if (!this.activeMission) {
      this.world.missionBeacon.visible = false;
      return;
    }
    this.world.missionBeacon.visible = true;
    const y = groundHeightAt(this.activeMission.targetX, this.activeMission.targetZ);
    this.world.missionBeacon.position.set(this.activeMission.targetX, y, this.activeMission.targetZ);
  }

  private syncPlotVisuals(force: boolean): void {
    for (let i = 0; i < this.world.plots.length; i++) {
      const p = this.world.plots[i];
      const v = (p.stage === 'empty' ? 0 : p.stage === 'planted' ? 10 : p.stage === 'watered' ? 20 + Math.floor(p.progress * 5) : 30) + (p.cropId ? p.cropId.length : 0);
      if (!force && this.plotVisualVersions[i] === v) continue;
      this.plotVisualVersions[i] = v;
      const group = this.world.plotGroups[i];
      while (group.children.length > 0) {
        group.remove(group.children[0]);
      }
      group.add(buildPlotVisual(p.cropId, p.stage, p.progress, this.textures));
    }
  }

  private updatePrompt(): void {
    if (this.mode !== 'playing' || this.panelOpen) {
      this.prompt = null;
      return;
    }
    if (this.activeVehicle) {
      if (
        this.activeVehicle.type === 'truck' &&
        this.activeMission?.kind === 'truck' &&
        Math.hypot(this.px - this.activeMission.targetX, this.pz - this.activeMission.targetZ) < 13.5
      ) {
        this.prompt = {
          key: 'E',
          labelBn:
            this.activeMission.phase === 'pickup'
              ? `ট্রাকে ${this.activeMission.cargoNameBn ?? 'মালামাল'} লোড করুন`
              : `${this.activeMission.cargoNameBn ?? 'মালামাল'} আনলোড করুন`,
        };
      } else {
        this.prompt = null;
      }
      return;
    }
    if (this.nearbyVehicle) {
      this.prompt = {
        key: 'F',
        labelBn: `${VEHICLES[this.nearbyVehicle.type].nameBn} চালান`,
      };
      return;
    }
    if (Math.hypot(this.px - 68, this.pz - 146) < 15) {
      this.prompt = { key: 'E', labelBn: 'রাজাবাজারে পণ্য বিক্রি করুন' };
      return;
    }
    if (Math.hypot(this.px - 76, this.pz - 58) < 13) {
      this.prompt = { key: 'E', labelBn: 'বগুড়ার দই কিনুন (৳৫৫০)' };
      return;
    }
    if (Math.hypot(this.px + 58, this.pz + 32) < 14) {
      this.prompt = { key: 'E', labelBn: 'গাড়ি শোরুম খুলুন' };
      return;
    }
    if (Math.hypot(this.px + 214, this.pz - 42) < 18) {
      this.prompt = { key: 'E', labelBn: 'চারমাথা বাস ও ট্রাক মিশন নিন' };
      return;
    }
    for (const prop of PROPERTIES) {
      if (Math.hypot(this.px - prop.x, this.pz - (prop.z + 8)) < 11) {
        const owned = this.save.ownedProperties.includes(prop.id);
        this.prompt = { key: 'E', labelBn: owned ? `${prop.nameBn} (আপনার)` : `${prop.nameBn} কিনুন` };
        return;
      }
    }
    for (const plot of this.world.plots) {
      if (Math.hypot(this.px - plot.x, this.pz - plot.z) < 3.6) {
        if (plot.stage === 'empty') {
          this.prompt = { key: 'E', labelBn: `${CROPS[this.save.selectedCrop].nameBn} লাগান (৳${CROPS[this.save.selectedCrop].seedCost})` };
        } else if (plot.stage === 'planted') {
          this.prompt = { key: 'E', labelBn: 'চারায় পানি দিন' };
        } else if (plot.stage === 'watered') {
          this.prompt = { key: '·', labelBn: `বড় হচ্ছে ${Math.round(plot.progress * 100)}%` };
        } else {
          this.prompt = { key: 'E', labelBn: 'পাকা ফসল তুলুন!' };
        }
        return;
      }
    }
    const tree = this.findNearestTree(5.4);
    if (tree) {
      this.prompt = { key: 'E', labelBn: `গাছ কাটুন (কুড়াল)` };
      return;
    }
    this.prompt = null;
  }

  private updateTraffic(dt: number): void {
    for (const t of this.traffic) {
      // Yield check: if player or player's vehicle is directly in front within 8m, slow down safely
      const fwdX = Math.sin(t.yaw);
      const fwdZ = Math.cos(t.yaw);
      const dxP = this.px - t.x;
      const dzP = this.pz - t.z;
      const along = dxP * fwdX + dzP * fwdZ;
      const lateral = Math.abs(dxP * fwdZ - dzP * fwdX);
      const blocked = along > 1.5 && along < 9.5 && lateral < 3.4;
      const effScale = blocked ? 0.08 : 1.0;

      if (t.mode === 'circle') {
        t.angle += t.angularSpeed * effScale * dt;
        t.x = Math.sin(t.angle) * t.radius;
        t.z = Math.cos(t.angle) * t.radius;
        t.y = groundHeightAt(t.x, t.z) + 0.04;
        t.yaw = t.angle + Math.PI / 2;
        for (const w of t.rig.wheels) w.rotation.x += dt * t.angularSpeed * 18 * effScale;
      } else {
        const [tx, tz] = t.waypoints[t.wpIndex];
        const dx = tx - t.x;
        const dz = tz - t.z;
        const dist = Math.hypot(dx, dz);
        const step = t.moveSpeed * effScale * dt;
        if (dist <= Math.max(2.5, step)) {
          t.wpIndex = (t.wpIndex + 1) % t.waypoints.length;
        } else {
          const targetYaw = Math.atan2(dx, dz);
          const diff = normalizeAngle(targetYaw - t.yaw);
          t.yaw = normalizeAngle(t.yaw + diff * Math.min(1, dt * 6));
          t.x += (dx / dist) * step;
          t.z += (dz / dist) * step;
        }
        t.y = groundHeightAt(t.x, t.z);
        for (const w of t.rig.wheels) w.rotation.x += step * 1.8;
      }
      t.rig.group.position.set(t.x, t.y, t.z);
      t.rig.group.rotation.y = t.yaw;
    }
  }

  private updatePedestrians(dt: number): void {
    for (const ped of this.pedestrians) {
      const [tx, tz] = ped.waypoints[ped.wpIndex];
      const dx = tx - ped.x;
      const dz = tz - ped.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        ped.wpIndex = (ped.wpIndex + 1) % ped.waypoints.length;
      } else {
        const targetYaw = Math.atan2(dx, dz);
        const diff = normalizeAngle(targetYaw - ped.yaw);
        ped.yaw = normalizeAngle(ped.yaw + diff * Math.min(1, dt * 7));
        ped.x += (dx / dist) * ped.speed * dt;
        ped.z += (dz / dist) * ped.speed * dt;
      }

      // Avoid clipping into buildings or parked vehicles
      for (const box of this.world.obstacleBoxes) {
        const res = resolveCircleVsAabb(ped.x, ped.z, 0.48, box);
        if (res.hit) {
          ped.x = res.x;
          ped.z = res.z;
        }
      }
      ped.y = groundHeightAt(ped.x, ped.z);
      ped.rig.group.position.set(ped.x, ped.y, ped.z);
      ped.rig.group.rotation.y = ped.yaw;

      // Analytical 2-bone IK stride when within 95m of camera/player
      if (Math.hypot(ped.x - this.px, ped.z - this.pz) < 95) {
        ped.walkPhase += ped.speed * dt * 2.1;
        const stride = 0.28;
        const liftL = Math.max(0, Math.sin(ped.walkPhase)) * 0.12;
        const liftR = Math.max(0, Math.sin(ped.walkPhase + Math.PI)) * 0.12;
        const ikL = solveTwoBoneIK(Math.cos(ped.walkPhase) * stride, 0.72 - liftL, 0.38, 0.36, 1);
        const ikR = solveTwoBoneIK(Math.cos(ped.walkPhase + Math.PI) * stride, 0.72 - liftR, 0.38, 0.36, 1);
        ped.rig.leftLeg.rotation.x = ikL.hipPitch;
        ped.rig.leftKnee.rotation.x = ikL.kneePitch;
        ped.rig.rightLeg.rotation.x = ikR.hipPitch;
        ped.rig.rightKnee.rotation.x = ikR.kneePitch;

        const swing = Math.sin(ped.walkPhase) * 0.2;
        const armL = solveTwoBoneIK(-swing, 0.52, 0.3, 0.26, -1);
        const armR = solveTwoBoneIK(swing, 0.52, 0.3, 0.26, -1);
        ped.rig.leftArm.rotation.x = armL.hipPitch;
        ped.rig.leftElbow.rotation.x = armL.kneePitch;
        ped.rig.rightArm.rotation.x = armR.hipPitch;
        ped.rig.rightElbow.rotation.x = armR.kneePitch;
        ped.rig.body.position.y = Math.abs(Math.sin(ped.walkPhase)) * 0.04;
      }
    }
  }

  private stepSimulation(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    this.world.timeUniform.value = this.elapsed;
    this.world.waterUniforms.uTime.value = this.elapsed;
    this.world.cloudUniforms.uTime.value = this.elapsed;

    // Spatial Chunk Streaming: stream 72m chunks around player (3x3 ring of chunks = 220m radius)
    updateChunkVisibility(this.world.chunks, this.px, this.pz, 3);

    for (let i = 0; i < this.world.boats.length; i++) {
      const b = this.world.boats[i];
      b.position.y = -0.62 + Math.sin(this.elapsed * 1.4 + i) * 0.08;
      b.rotation.z = Math.sin(this.elapsed * 0.9 + i) * 0.03;
    }

    this.updateTraffic(dt);
    this.updatePedestrians(dt);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toast = null;
        this.emitHud();
      }
    }

    if (this.world.missionBeacon.visible) {
      this.world.missionBeacon.rotation.y += dt * 1.8;
      const s = 1 + Math.sin(this.elapsed * 3.5) * 0.08;
      this.world.missionBeacon.children[0].scale.set(s, s, 1);
    }

    if (this.mode === 'title') {
      this.titleOrbitAngle += dt * 0.14;
      const rad = 46;
      this.camera.position.set(
        Math.sin(this.titleOrbitAngle) * rad,
        18 + Math.sin(this.titleOrbitAngle * 0.7) * 3,
        Math.cos(this.titleOrbitAngle) * rad,
      );
      this.camera.lookAt(0, 5, 0);
      return;
    }

    if (this.mode !== 'playing') return;

    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.updateParticles(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    // Trees animation (fall / flash / respawn)
    for (const t of this.world.trees) {
      if (t.flashTimer > 0) {
        t.flashTimer -= dt;
        t.group.rotation.z = Math.sin(t.flashTimer * 55) * 0.08;
      } else if (t.alive) {
        t.group.rotation.z = Math.sin(this.elapsed * 1.1 + t.id) * 0.014;
      }
      if (!t.alive) {
        if (t.fallProgress < 1) {
          t.fallProgress = Math.min(1, t.fallProgress + dt * 1.4);
          t.group.rotation.z = Math.sin(t.fallProgress * Math.PI * 0.5) * (Math.PI * 0.48);
          if (t.fallProgress >= 1) {
            t.group.visible = false;
            t.stump.visible = true;
          }
        }
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.alive = true;
          t.hp = t.maxHp;
          t.fallProgress = 0;
          t.group.rotation.z = 0;
          t.group.visible = true;
          t.stump.visible = false;
        }
      }
    }

    // Garden crops tick
    let plotChanged = false;
    for (let i = 0; i < this.world.plots.length; i++) {
      const before = this.world.plots[i];
      const after = tickPlot(before, dt);
      if (after.stage !== before.stage || Math.floor(after.progress * 5) !== Math.floor(before.progress * 5)) {
        this.world.plots[i] = after;
        plotChanged = true;
      }
    }
    if (plotChanged) this.syncPlotVisuals(false);

    // Passive property rental income every 20s
    const passivePerMin = calculatePassiveIncome(this.save.ownedProperties);
    if (passivePerMin > 0) {
      this.passiveTimer += dt;
      if (this.passiveTimer >= 20) {
        this.passiveTimer = 0;
        const payout = Math.round(passivePerMin / 3);
        this.save.money += payout;
        this.save.totalEarned += payout;
        persistSaveToStorage(this.save);
        this.pushToast(`বাড়ি ভাড়া আয়: +${formatTaka(payout)}`, 'green');
        this.checkVictory();
      }
    }

    if (!this.panelOpen) {
      if (this.justPressed.has('KeyF') || this.virtualVehiclePending) {
        this.virtualVehiclePending = false;
        if (this.activeVehicle) {
          this.exitVehicle();
        } else if (this.nearbyVehicle) {
          this.enterVehicle(this.nearbyVehicle);
        }
      }
      if (this.justPressed.has('KeyE') || this.virtualInteractPending) {
        this.virtualInteractPending = false;
        this.handleInteract();
      }
      if ((this.justPressed.has('KeyQ') || this.virtualHornPending) && this.activeVehicle) {
        this.virtualHornPending = false;
        this.audio.unlock();
        this.audio.playHorn(
          this.activeVehicle.type === 'bus' ||
            this.activeVehicle.type === 'hanif_bus' ||
            this.activeVehicle.type === 'truck',
        );
      } else {
        this.virtualHornPending = false;
      }

      if (this.activeVehicle) {
        this.updateVehicleControl(this.activeVehicle, dt);
      } else {
        this.updatePlayerOnFoot(dt);
      }
    } else {
      this.virtualVehiclePending = false;
      this.virtualInteractPending = false;
      this.virtualJumpPending = false;
      this.virtualHornPending = false;
    }
    this.justPressed.clear();

    // Active Mission arrival / Truck 2-Phase Load & Unload check
    if (this.activeMission) {
      if (this.activeMission.kind === 'bus' || this.activeMission.kind === 'cng') {
        const dist = Math.hypot(this.px - this.activeMission.targetX, this.pz - this.activeMission.targetZ);
        if (dist < 11.5) {
          const stopsList = this.activeMission.kind === 'bus' ? BUS_ROUTE_STOPS : CNG_ROUTE_STOPS;
          this.activeMission.stopsRemaining -= 1;
          this.audio.playCash();
          this.spawnParticles(this.px, this.py + 1.5, this.pz, 0xf4c430, 18, 5);
          if (this.activeMission.stopsRemaining <= 0) {
            this.completeActiveMission();
          } else {
            const nextIdx = (this.activeMission.totalStops - this.activeMission.stopsRemaining) % stopsList.length;
            const nextStop = stopsList[nextIdx];
            this.activeMission.targetX = nextStop.x;
            this.activeMission.targetZ = nextStop.z;
            this.activeMission.objectiveBn = `পরবর্তী স্টপেজ: "${nextStop.nameBn}"`;
            this.updateBeaconPosition();
            this.pushToast(`স্টপেজ সম্পন্ন! এবার "${nextStop.nameBn}" যান।`, 'green');
          }
        }
      } else if (this.activeMission.kind === 'truck' && this.activeVehicle?.type === 'truck') {
        const dist = Math.hypot(this.px - this.activeMission.targetX, this.pz - this.activeMission.targetZ);
        if (dist < 12.0 && Math.abs(this.activeVehicle.speed) < 5.0) {
          this.truckStayTimer += dt;
          if (this.truckStayTimer >= 0.45) {
            this.completeTruckCargoStep();
          }
        } else {
          this.truckStayTimer = 0;
        }
      }
    }

    // Track nearest vehicle when on foot (relative to vehicle length so buses & trucks board smoothly)
    this.nearbyVehicle = null;
    if (!this.activeVehicle) {
      let bestD = 4.6;
      for (const v of this.vehicles) {
        const edgeDist = Math.max(
          0,
          Math.hypot(this.px - v.x, this.pz - v.z) - VEHICLES[v.type].length * 0.36,
        );
        if (edgeDist < bestD) {
          bestD = edgeDist;
          this.nearbyVehicle = v;
        }
      }
    }

    this.updatePrompt();

    this.sunLight.target.position.set(this.px, 0, this.pz);
    this.sunLight.position.set(this.px + this.sunOffset.x, this.sunOffset.y, this.pz + this.sunOffset.z);

    if (this.motionBlurPass) {
      const targetBlur = this.activeVehicle
        ? Math.max(0, Math.min(0.65, (Math.abs(this.activeVehicle.speed) - 14) / 24))
        : 0;
      const cur = this.motionBlurPass.uniforms.uAmount.value as number;
      this.motionBlurPass.uniforms.uAmount.value = cur + (targetBlur - cur) * Math.min(1, dt * 6);
    }

    this.updateCamera(dt);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayerOnFoot(dt: number): void {
    const keyFwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const keyTurn = (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) - (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    const targetFwd = Math.abs(this.virtualMoveY) > 0.04 ? this.virtualMoveY : keyFwd;
    const targetTurn = Math.abs(this.virtualMoveX) > 0.04 ? -this.virtualMoveX : keyTurn;

    this.smoothMoveY = THREE.MathUtils.damp(this.smoothMoveY, targetFwd, 12, dt);
    this.smoothMoveX = THREE.MathUtils.damp(this.smoothMoveX, targetTurn, 12, dt);

    const fwd = this.smoothMoveY;
    const turn = this.smoothMoveX;
    const mag = Math.min(1, Math.hypot(fwd, turn));
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint;

    let moveX = 0;
    let moveZ = 0;
    if (mag > 0.05) {
      this.camera.getWorldDirection(_v3);
      _v3.y = 0;
      if (_v3.lengthSq() > 0.0001) _v3.normalize();
      _v3b.set(-_v3.z, 0, _v3.x);
      moveX = _v3.x * fwd - _v3b.x * turn;
      moveZ = _v3.z * fwd - _v3b.z * turn;
      const len = Math.hypot(moveX, moveZ);
      if (len > 0.001) {
        moveX /= len;
        moveZ /= len;
        const speed = (sprint ? 14.0 : 8.2) * mag;
        this.px += moveX * speed * dt;
        this.pz += moveZ * speed * dt;
        const targetYaw = Math.atan2(moveX, moveZ);
        const diff = normalizeAngle(targetYaw - this.pyaw);
        this.pyaw += diff * Math.min(1, dt * 10);
        this.walkPhase += speed * dt * 1.15;
      }
    }

    if ((this.justPressed.has('Space') || this.virtualJumpPending) && this.onGround) {
      this.virtualJumpPending = false;
      this.pvy = 8.4;
      this.onGround = false;
      this.audio.playJump();
    } else {
      this.virtualJumpPending = false;
    }

    // Solid zero-clipping collision: River + Buildings + Trees/Poles + Vehicles + Traffic
    if (isInRiver(this.px, this.pz)) {
      this.px -= moveX * 14 * dt;
      this.pz -= moveZ * 14 * dt;
    }
    for (const box of this.world.obstacleBoxes) {
      const res = resolveCircleVsAabb(this.px, this.pz, 0.55, box);
      if (res.hit) {
        this.px = res.x;
        this.pz = res.z;
      }
    }
    for (const cir of this.world.obstacleCircles) {
      const res = resolveCircleVsCircle(this.px, this.pz, 0.55, cir);
      if (res.hit) {
        this.px = res.x;
        this.pz = res.z;
      }
    }
    for (const v of this.vehicles) {
      const spec = VEHICLES[v.type];
      const caps = getVehicleCapsuleCircles({
        x: v.x,
        z: v.z,
        yaw: v.yaw,
        width: spec.width,
        length: spec.length,
      });
      for (const c of caps) {
        const res = resolveCircleVsCircle(this.px, this.pz, 0.55, c);
        if (res.hit) {
          this.px = res.x;
          this.pz = res.z;
        }
      }
    }
    for (const t of this.traffic) {
      const spec = VEHICLES[t.type];
      const caps = getVehicleCapsuleCircles({
        x: t.x,
        z: t.z,
        yaw: t.yaw,
        width: spec.width,
        length: spec.length,
      });
      for (const c of caps) {
        const res = resolveCircleVsCircle(this.px, this.pz, 0.55, c);
        if (res.hit) {
          this.px = res.x;
          this.pz = res.z;
        }
      }
    }

    const cl = clampToWorld(this.px, this.pz, 10);
    this.px = cl.x;
    this.pz = cl.z;

    const gy = groundHeightAt(this.px, this.pz);
    this.pvy -= 22 * dt;
    this.py += this.pvy * dt;
    if (this.py <= gy) {
      this.py = gy;
      this.pvy = 0;
      this.onGround = true;
    }

    // 2-Bone IK walk & chop animations
    const moving = mag > 0.05 && this.onGround;
    const stride = moving ? 0.34 : 0;
    const liftL = moving ? Math.max(0, Math.sin(this.walkPhase)) * 0.16 : 0;
    const liftR = moving ? Math.max(0, Math.sin(this.walkPhase + Math.PI)) * 0.16 : 0;
    const footFwdL = moving ? Math.cos(this.walkPhase) * stride : this.onGround ? 0.02 : 0.18;
    const footFwdR = moving ? Math.cos(this.walkPhase + Math.PI) * stride : this.onGround ? -0.02 : -0.14;
    const footDownL = this.onGround ? 0.72 - liftL : 0.56;
    const footDownR = this.onGround ? 0.72 - liftR : 0.62;

    const ikLegL = solveTwoBoneIK(footFwdL, footDownL, 0.38, 0.36, 1);
    const ikLegR = solveTwoBoneIK(footFwdR, footDownR, 0.38, 0.36, 1);
    this.playerRig.leftLeg.rotation.x = ikLegL.hipPitch;
    this.playerRig.leftKnee.rotation.x = ikLegL.kneePitch;
    this.playerRig.rightLeg.rotation.x = ikLegR.hipPitch;
    this.playerRig.rightKnee.rotation.x = ikLegR.kneePitch;

    const swing = moving ? Math.sin(this.walkPhase) * 0.24 : 0;
    const ikArmL = solveTwoBoneIK(-swing, 0.52, 0.3, 0.26, -1);
    this.playerRig.leftArm.rotation.x = ikArmL.hipPitch;
    this.playerRig.leftElbow.rotation.x = ikArmL.kneePitch;

    if (this.chopAnimTimer > 0) {
      this.chopAnimTimer -= dt;
      const t = 1 - Math.max(0, this.chopAnimTimer / 0.28);
      const reachFwd = Math.sin(t * Math.PI) * 0.48 + 0.06;
      const reachDown = 0.25 + (1 - Math.sin(t * Math.PI)) * 0.2;
      const ikChop = solveTwoBoneIK(reachFwd, reachDown, 0.3, 0.26, -1);
      this.playerRig.rightArm.rotation.x = ikChop.hipPitch - 0.85 + Math.sin(t * Math.PI) * 1.45;
      this.playerRig.rightElbow.rotation.x = ikChop.kneePitch;
      if (this.chopAnimTimer <= 0) this.playerRig.axe.visible = false;
    } else {
      const ikArmR = solveTwoBoneIK(swing, 0.52, 0.3, 0.26, -1);
      this.playerRig.rightArm.rotation.x = ikArmR.hipPitch;
      this.playerRig.rightElbow.rotation.x = ikArmR.kneePitch;
    }

    this.playerRig.body.position.y = moving ? Math.abs(Math.sin(this.walkPhase)) * 0.06 : 0;
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.y = this.pyaw;
  }

  private updateVehicleControl(v: VehicleEntity, dt: number): void {
    const spec = VEHICLES[v.type];
    const keyThrottle = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const keySteer = (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) - (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);
    const targetThrottle = Math.abs(this.virtualMoveY) > 0.04 ? this.virtualMoveY : keyThrottle;
    const targetSteer = Math.abs(this.virtualMoveX) > 0.04 ? -this.virtualMoveX : keySteer;

    this.smoothMoveY = THREE.MathUtils.damp(this.smoothMoveY, targetThrottle, 10, dt);
    this.smoothMoveX = THREE.MathUtils.damp(this.smoothMoveX, targetSteer, 9.5, dt);

    const throttle = this.smoothMoveY;
    const steer = this.smoothMoveX;
    const brake = this.keys.has('Space') || this.virtualBrake;
    const turbo = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualSprint;
    v.prevSpeed = v.speed;

    const topSpeed = spec.maxSpeed * (turbo ? 1.22 : 1);
    if (brake) {
      v.speed *= Math.max(0, 1 - dt * 5.8);
    } else if (throttle > 0.05) {
      v.speed = Math.min(topSpeed, v.speed + spec.accel * throttle * (turbo ? 1.25 : 1) * dt);
    } else if (throttle < -0.05) {
      v.speed = Math.max(-spec.maxSpeed * 0.45, v.speed + spec.accel * 1.15 * throttle * dt);
    } else {
      v.speed *= Math.max(0, 1 - dt * 2.1);
      if (Math.abs(v.speed) < 0.08) v.speed = 0;
    }

    if (Math.abs(v.speed) > 0.35) {
      const dirSign = v.speed >= 0 ? 1 : -1;
      const steerScale = Math.min(1, Math.abs(v.speed) / 5.5);
      // Slight speed-sensitive damping so highway driving feels rock solid
      const highSpeedStabilizer = 1 - Math.min(0.35, Math.abs(v.speed) / (spec.maxSpeed * 2.4));
      v.yaw += steer * spec.turnRate * steerScale * highSpeedStabilizer * dirSign * dt;
    }

    const prevX = v.x;
    const prevZ = v.z;
    v.x += Math.sin(v.yaw) * v.speed * dt;
    v.z += Math.cos(v.yaw) * v.speed * dt;

    // Multi-sphere chassis capsule collision so long buses/trucks NEVER clip front or tail!
    const caps = getVehicleCapsuleCircles({
      x: v.x,
      z: v.z,
      yaw: v.yaw,
      width: spec.width,
      length: spec.length,
    });

    if (isInRiver(v.x, v.z) || isInRiver(caps[0].x, caps[0].z) || isInRiver(caps[1].x, caps[1].z)) {
      v.x = prevX;
      v.z = prevZ;
      v.speed *= -0.3;
      this.audio.playBump();
    }

    let collided = false;
    for (const c of caps) {
      const offX = v.x - c.x;
      const offZ = v.z - c.z;
      let cx = c.x;
      let cz = c.z;
      for (const box of this.world.obstacleBoxes) {
        const res = resolveCircleVsAabb(cx, cz, c.r, box);
        if (res.hit) {
          cx = res.x;
          cz = res.z;
          collided = true;
        }
      }
      for (const cir of this.world.obstacleCircles) {
        const res = resolveCircleVsCircle(cx, cz, c.r, cir);
        if (res.hit) {
          cx = res.x;
          cz = res.z;
          collided = true;
        }
      }
      v.x = cx + offX;
      v.z = cz + offZ;
    }

    // Solid Vehicle-vs-Vehicle separation against every other parked vehicle
    for (const other of this.vehicles) {
      if (other.id === v.id) continue;
      const oSpec = VEHICLES[other.type];
      const res = resolveVehicleVsVehicle(
        { x: v.x, z: v.z, yaw: v.yaw, width: spec.width, length: spec.length },
        { x: other.x, z: other.z, yaw: other.yaw, width: oSpec.width, length: oSpec.length },
        false,
      );
      if (res.hit) {
        v.x = res.ax;
        v.z = res.az;
        other.x = res.bx;
        other.z = res.bz;
        other.y = groundHeightAt(other.x, other.z);
        other.rig.group.position.set(other.x, other.y, other.z);
        collided = true;
      }
    }

    // Solid Vehicle-vs-Traffic separation so you never drive inside buses/CNGs/rickshaws
    for (const t of this.traffic) {
      const tSpec = VEHICLES[t.type];
      const res = resolveVehicleVsVehicle(
        { x: v.x, z: v.z, yaw: v.yaw, width: spec.width, length: spec.length },
        { x: t.x, z: t.z, yaw: t.yaw, width: tSpec.width, length: tSpec.length },
        true,
      );
      if (res.hit) {
        v.x = res.ax;
        v.z = res.az;
        collided = true;
      }
    }

    if (collided) {
      if (Math.abs(v.speed) > 5.5) {
        this.trauma = Math.min(1, this.trauma + 0.28);
        this.audio.playBump();
      }
      v.speed *= 0.42;
    }

    const cl = clampToWorld(v.x, v.z, 12);
    v.x = cl.x;
    v.z = cl.z;
    v.y = groundHeightAt(v.x, v.z);

    v.rig.group.position.set(v.x, v.y, v.z);
    v.rig.group.rotation.y = v.yaw;

    const accelRatio = Math.max(-1, Math.min(1, (v.speed - v.prevSpeed) / Math.max(0.01, dt * 16)));
    const targetPitch = -accelRatio * 0.065;
    const speedFactor = Math.min(1, Math.abs(v.speed) / Math.max(6, spec.maxSpeed * 0.6));
    const targetRoll = steer * speedFactor * 0.085;
    const pRes = stepSpringDamper(v.pitch, v.pitchVel, targetPitch, 32, 6.5, dt);
    const rRes = stepSpringDamper(v.roll, v.rollVel, targetRoll, 28, 6.0, dt);
    v.pitch = pRes.value;
    v.pitchVel = pRes.velocity;
    v.roll = rRes.value;
    v.rollVel = rRes.velocity;
    v.rig.chassis.rotation.x = v.pitch;
    v.rig.chassis.rotation.z = v.roll;

    for (const w of v.rig.wheels) w.rotation.x += v.speed * dt * 2.1;

    this.px = v.x;
    this.py = v.y;
    this.pz = v.z;
    this.pyaw = v.yaw;

    this.audio.updateEngine(true, Math.abs(v.speed) / spec.maxSpeed);
  }

  private updateCamera(dt: number): void {
    const yaw = this.activeVehicle ? this.activeVehicle.yaw : this.pyaw;
    let dist = 10.5;
    let height = 5.4;
    let lookHeight = 2.2;

    if (this.activeVehicle) {
      const vLen = VEHICLES[this.activeVehicle.type].length;
      dist = vLen * 1.35 + 6.5;
      height = vLen * 0.36 + 4.4;
      lookHeight = 2.1;
    }

    if (this.cameraMode === 'wide') {
      dist *= 1.65;
      height *= 1.55;
    } else if (this.cameraMode === 'overhead') {
      dist = 14;
      height = 40;
      lookHeight = 0;
    }

    if (this.activeVehicle && Math.abs(this.activeVehicle.speed) > 4) {
      this.camYawOffset *= Math.exp(-2.2 * dt);
    }

    const orbitYaw = yaw + this.camYawOffset;
    const tx = this.px - Math.sin(orbitYaw) * dist;
    const tz = this.pz - Math.cos(orbitYaw) * dist;
    const ty = Math.max(this.py + 1.8, this.py + height + this.camPitchOffset * 10);

    const damp = 1 - Math.exp(-6.2 * dt);
    this.camPos.x += (tx - this.camPos.x) * damp;
    this.camPos.y += (ty - this.camPos.y) * damp;
    this.camPos.z += (tz - this.camPos.z) * damp;

    const lx = this.px + Math.sin(yaw) * (this.activeVehicle ? 5 : 2.5);
    const lz = this.pz + Math.cos(yaw) * (this.activeVehicle ? 5 : 2.5);
    const ly = this.py + lookHeight;
    this.camLook.x += (lx - this.camLook.x) * damp;
    this.camLook.y += (ly - this.camLook.y) * damp;
    this.camLook.z += (lz - this.camLook.z) * damp;

    const spd = this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0;
    const targetFov = 58 + Math.min(12, spd * 0.34);
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-4 * dt));
    this.camera.updateProjectionMatrix();

    const shake = this.trauma * this.trauma * 0.85;
    this.camera.position.set(
      this.camPos.x + (Math.random() - 0.5) * shake,
      this.camPos.y + (Math.random() - 0.5) * shake,
      this.camPos.z + (Math.random() - 0.5) * shake,
    );
    this.camera.lookAt(this.camLook);
  }

  private emitHud(): void {
    const netWorth = calculateNetWorth(this.save);
    let plotsRipe = 0;
    let plotsWatered = 0;
    let plotsEmpty = 0;
    for (const p of this.world.plots) {
      if (p.stage === 'ripe') plotsRipe++;
      else if (p.stage === 'watered') plotsWatered++;
      else if (p.stage === 'empty') plotsEmpty++;
    }

    this.onHud({
      mode: this.mode,
      money: Math.round(this.save.money),
      netWorth,
      rankBn: getRankBn(netWorth),
      areaNameBn: getAreaNameBn(this.px, this.pz),
      speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0,
      inVehicle: this.activeVehicle ? this.activeVehicle.type : null,
      inVehicleNameBn: this.activeVehicle ? VEHICLES[this.activeVehicle.type].nameBn : null,
      cameraMode: this.cameraMode,
      timeOfDay: this.timeOfDay,
      muted: this.audio.isMuted(),
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.pyaw,
      inventory: { ...this.save.inventory },
      ownedVehicles: [...this.save.ownedVehicles],
      ownedProperties: [...this.save.ownedProperties],
      selectedCrop: this.save.selectedCrop,
      activeMission: this.activeMission ? { ...this.activeMission } : null,
      completedMissions: this.save.completedMissions,
      treesChopped: this.save.treesChopped,
      cropsHarvested: this.save.cropsHarvested,
      totalEarned: Math.round(this.save.totalEarned),
      prompt: this.prompt,
      toast: this.toast,
      passiveIncomePerMin: calculatePassiveIncome(this.save.ownedProperties),
      panelOpen: this.panelOpen,
      panelTab: this.panelTab,
      plotsRipe,
      plotsWatered,
      plotsEmpty,
      victoryAvailable: netWorth >= VICTORY_NET_WORTH,
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    this.stepSimulation(rawDt);
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.scheduleNextTick();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.clearInputs);
    this.audio.dispose();
    this.composer?.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
