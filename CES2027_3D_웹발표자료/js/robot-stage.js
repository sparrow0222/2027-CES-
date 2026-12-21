/**
 * CES 2027 Physical AI — Blender 5.3 Stealth Dark-Titanium Optimus Humanoid (.glb) 3D Stage
 * - Slide 01: Synchronized 10-Humanoid Formation (UBTECH Walker-style precision rows turning heads in unison & marching forward!)
 * - Slide 02: 3D Robot completely hidden for clean PAC 2026 4-photo gallery focus
 * - Slide 03: Shipyard steel plate welding with downward-aimed welding torch right on the glowing seam + balanced right framing
 * - Slide 04: True two-hand palm-locked smart logistics crate picking, lifting & palletizing (zero box-hand separation!)
 * - Slide 05: Factory floor walk -> 5-finger precision industrial stator closeup + balanced right framing
 * - Slide 06: VLA industrial workcell (All -> Brain -> Body -> Field)
 * - Slide 07: B2B EV battery assembly <-> B2C smart home care + balanced right framing
 * - Slide 08: Daegu Mobility & Robotics — EV Wheel Hub Pneumatic Torque Wrench Lug-Bolting + 5-Industry Halo
 * - Slide 09: National Robot Test Field proving ground obstacle run + balanced right framing
 * - Slide 10: CES 2027 industrial QC rig inspection + balanced right framing
 * - Slide 11: Mission complete bow & 5-finger wave + balanced right framing
 */
(function (global) {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (t) => t * t * (3 - 2 * t);

  const PIVOT_H = 0.868;

  class RobotStage {
    constructor(canvas) {
      this.canvas = canvas;
      this.progress = 0;
      this.targetProgress = 0;
      this.activeSlide = 0;
      this.slideTime = 0;

      this.subFocus = {
        s5: 'walk',
        s6: 'all',
        s7: 'b2b'
      };

      this.mouse = { x: 0, y: 0 };
      this.dragRotY = 0;
      this.dragRotX = 0;
      this.targetDragY = 0;
      this.targetDragX = 0;
      this.isDragging = false;
      this.lastPointer = { x: 0, y: 0 };

      this.clock = new THREE.Clock();
      this.time = 0;

      this.curCamPos = new THREE.Vector3(0.05, 1.38, 3.65);
      this.curCamLook = new THREE.Vector3(0.04, 1.04, -0.25);
      this.curRobotPos = new THREE.Vector3(0.68, 0, 0.55);
      this.curRobotRotY = -0.62;

      this.bones = {};
      this.boneRest = {};
      this.boneEulerCur = {};
      this.squadClones = []; // Synchronized Slide 1 companion humanoids!
      this.rigReady = false;
      this.matCyanRim = null;

      this._tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
      this._tmpQChar = new THREE.Quaternion();
      this._tmpQLoc = new THREE.Quaternion();
      this._tmpVecA = new THREE.Vector3();
      this._tmpVecB = new THREE.Vector3();
      this._tmpVecC = new THREE.Vector3();

      this._initRenderer();
      this._initScene();
      this._initLights();
      this._buildStudioHorizon();
      this._initRobotRoot();
      this._buildIndustrialProps();
      this._buildNeuralSynapseField();
      this._loadBlenderHumanoid();
      this._bindEvents();
      this._animate();
    }

    _initRenderer() {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }

    _initScene() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0xffffff);
      // Soft atmospheric depth fog makes the receding Slide 1 humanoid formation fade cinematically into pure white!
      this.scene.fog = new THREE.Fog(0xffffff, 5.2, 13.5);

      this.camera = new THREE.PerspectiveCamera(
        36,
        window.innerWidth / window.innerHeight,
        0.05,
        50
      );
      this.camera.position.copy(this.curCamPos);

      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x9ea5a8);

      const addPanel = (w, h, color, pos, rot) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
        );
        m.position.set(...pos);
        m.rotation.set(...rot);
        envScene.add(m);
      };
      addPanel(8, 8, 0xffffff, [0, 9, 1], [Math.PI / 2, 0, 0]);
      addPanel(1.9, 8.5, 0xffffff, [4.6, 3.6, 5.4], [0, -Math.PI / 4, 0]);
      addPanel(1.9, 8.5, 0xffffff, [-4.6, 3.6, 5.4], [0, Math.PI / 4, 0]);
      addPanel(12, 10, 0x16191d, [-7.5, 2.2, -0.5], [0, Math.PI / 2, 0]);
      addPanel(12, 10, 0x1a1e22, [7.5, 2.2, -0.5], [0, -Math.PI / 2, 0]);
      addPanel(14, 7, 0x121518, [0, 3.0, -8.5], [0, 0, 0]);
      addPanel(14, 14, 0x8a9092, [0, -6, 0], [-Math.PI / 2, 0, 0]);

      this.envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envRT.texture;
      pmrem.dispose();
    }

    _initLights() {
      const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa2a4, 0.88);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xffffff, 1.48);
      key.position.set(3.2, 6.4, 4.6);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 18;
      key.shadow.camera.left = -4.5;
      key.shadow.camera.right = 4.5;
      key.shadow.camera.top = 4.5;
      key.shadow.camera.bottom = -4.5;
      key.shadow.bias = -0.0004;
      key.shadow.radius = 3.5;
      this.scene.add(key);

      const fill = new THREE.DirectionalLight(0xeef5f7, 0.62);
      fill.position.set(-4.6, 3.2, 2.4);
      this.scene.add(fill);

      const rim = new THREE.DirectionalLight(0xdce8eb, 0.92);
      rim.position.set(-1.8, 4.2, -5.0);
      this.scene.add(rim);
    }

    _buildStudioHorizon() {
      this.shadowFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 30),
        new THREE.ShadowMaterial({ opacity: 0.16 })
      );
      this.shadowFloor.rotation.x = -Math.PI / 2;
      this.shadowFloor.position.y = 0.001;
      this.shadowFloor.receiveShadow = true;
      this.scene.add(this.shadowFloor);
    }

    _initRobotRoot() {
      this.robot = new THREE.Group();
      this.scene.add(this.robot);

      this.bodyPivot = new THREE.Group();
      this.bodyPivot.position.set(0, PIVOT_H, 0);
      this.robot.add(this.bodyPivot);

      this.modelRoot = new THREE.Group();
      this.modelRoot.position.set(0, -PIVOT_H, 0);
      this.bodyPivot.add(this.modelRoot);

      // Slide 1 Synchronized Formation Squad Container (visible ONLY on Slide 1!)
      this.squadGroup = new THREE.Group();
      this.robot.add(this.squadGroup);

      // Slide 6 Bone-Attached Halos
      this.brainHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.140, 0.0032, 12, 64),
        new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.0 })
      );
      this.bodyHalo = new THREE.Mesh(
        new THREE.TorusGeometry(0.112, 0.0035, 12, 48),
        new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.0 })
      );

      // Slide 5 Precision Industrial Stator / Sensor Core held inside right 5-finger palm
      this.handPrismGroup = new THREE.Group();
      const coreMat = new THREE.MeshStandardMaterial({ color: 0x2b3035, metalness: 0.82, roughness: 0.24 });
      const ringMat = new THREE.MeshStandardMaterial({ color: 0x008738, metalness: 0.35, roughness: 0.30, emissive: 0x005c26, emissiveIntensity: 0.45 });
      this.handPrism = new THREE.Group();
      this.handPrism.add(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.036, 16), coreMat));
      this.handPrism.add(new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.004, 10, 24), ringMat));
      this.handPrism.add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.044, 6), new THREE.MeshStandardMaterial({ color: 0xcfd6dc, metalness: 0.94, roughness: 0.16 })));
      this.handPrismGroup.add(this.handPrism);

      this.tactileRings = [];
      for (let k = 0; k < 3; k++) {
        const tr = new THREE.Mesh(
          new THREE.TorusGeometry(0.024 + k * 0.015, 0.0018, 8, 32),
          new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.65 - k * 0.15 })
        );
        tr.rotation.y = Math.PI / 2;
        this.handPrismGroup.add(tr);
        this.tactileRings.push(tr);
      }
      this.handPrismGroup.visible = false;

      // ---- SLIDE 3: DOWNWARD-AIMED PRECISION ROBOTIC WELDING TORCH (nozzle aimed straight DOWN onto steel plate!) ----
      // In Wrist_R character-space rest frame, when arm is raised forward (shR ~ -0.78, elR ~ -0.75 => total pitch ~ -88°):
      //   local -Y points FORWARD (+Z), local -Z points DOWNWARD (-Y in world)!!
      // So orienting the torch gun barrel along -Z (with slight forward tilt -Y) aims the glowing arc nozzle CLEANLY DOWN onto the steel plate!
      this.weldTorchGroup = new THREE.Group();
      const matGunDark = new THREE.MeshStandardMaterial({ color: 0x1d2126, metalness: 0.65, roughness: 0.32 });
      const matGunAlum = new THREE.MeshStandardMaterial({ color: 0xcfd6dc, metalness: 0.92, roughness: 0.16 });
      // Pistol grip sitting cleanly inside the curled right palm (along local Y)
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.11, 14), matGunDark);
      this.weldTorchGroup.add(grip);
      // Angled torch neck curving cleanly DOWNWARD (-Z in local rest frame -> -Y world when forearm is horizontal!)
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.013, 0.125, 16), matGunDark);
      barrel.rotation.x = Math.PI / 2 + 0.25;
      barrel.position.set(0, -0.048, -0.055);
      this.weldTorchGroup.add(barrel);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.010, 0.088, 16), matGunAlum);
      nozzle.rotation.x = Math.PI / 2 + 0.25;
      nozzle.position.set(0, -0.072, -0.152);
      this.weldTorchGroup.add(nozzle);
      // Glowing cyan-white precision laser/arc tip at bottom of downward nozzle!
      this.weldArcTip = new THREE.Mesh(
        new THREE.SphereGeometry(0.015, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x56f5ff, transparent: true, opacity: 0.94 })
      );
      this.weldArcTip.position.set(0, -0.084, -0.200);
      this.weldTorchGroup.add(this.weldArcTip);
      this.weldTorchGroup.visible = false;

      // ---- SLIDE 8: INDUSTRIAL PNEUMATIC IMPACT TORQUE WRENCH (for EV Wheel-Hub Lug Bolting!) ----
      // When arm reaches forward horizontally toward the vertical EV wheel hub, local -Y points STRAIGHT FORWARD into the lug bolts!
      this.torqueWrenchGroup = new THREE.Group();
      const wBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.16, 16), matGunDark);
      wBody.position.set(0, -0.055, 0.024);
      this.torqueWrenchGroup.add(wBody);
      const wCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.026, 16), new THREE.MeshStandardMaterial({ color: 0x008738, metalness: 0.25, roughness: 0.35 }));
      wCollar.position.set(0, -0.110, 0.024);
      this.torqueWrenchGroup.add(wCollar);
      // Chrome impact socket extending straight forward along -Y into the wheel lug nuts!
      const wSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.095, 12), matGunAlum);
      wSocket.position.set(0, -0.175, 0.024);
      this.torqueWrenchGroup.add(wSocket);
      const wHandle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, 0.095), matGunDark);
      wHandle.position.set(0, -0.015, -0.018);
      this.torqueWrenchGroup.add(wHandle);
      this.torqueWrenchGroup.visible = false;

      // Palm center markers for exact two-handed Slide 4 logistics crate locking!
      this.palmMarkerL = new THREE.Object3D();
      this.palmMarkerR = new THREE.Object3D();
    }

    _decodeBase64ToArrayBuffer(b64) {
      const bin = global.atob(b64);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return bytes.buffer;
    }

    _loadBlenderHumanoid() {
      const loader = new THREE.GLTFLoader();
      const onLoaded = (gltf) => this._setupLoadedGLTF(gltf);
      const onError = (err) => { console.error('Failed to load Blender Optimus GLB:', err); };

      if (global.OPTIMUS_GLB_B64) {
        try {
          const buf = this._decodeBase64ToArrayBuffer(global.OPTIMUS_GLB_B64);
          loader.parse(buf, '', onLoaded, onError);
          return;
        } catch (e) {
          console.warn('Inline GLB decode failed, falling back to URL fetch:', e);
        }
      }
      loader.load('assets/models/optimus_humanoid.glb', onLoaded, undefined, onError);
    }

    /**
     * Proper Three.js r147 SkinnedMesh + Skeleton clone so each Slide 1 formation humanoid
     * renders independently at its exact formation slot while mirroring the hero's 37-bone pose!
     */
    _cloneSkinnedRoot(sourceRoot) {
      const clone = sourceRoot.clone(true);
      const cloneBones = {};
      clone.traverse((o) => {
        if (o.isBone) cloneBones[o.name] = o;
      });

      const origSkinned = [];
      sourceRoot.traverse((o) => { if (o.isSkinnedMesh) origSkinned.push(o); });
      const cloneSkinned = [];
      clone.traverse((o) => { if (o.isSkinnedMesh) cloneSkinned.push(o); });

      cloneSkinned.forEach((cMesh, idx) => {
        const oMesh = origSkinned[idx];
        cMesh.frustumCulled = false;
        cMesh.castShadow = true;
        cMesh.receiveShadow = true;
        if (oMesh && oMesh.skeleton) {
          const newBones = oMesh.skeleton.bones.map((b) => cloneBones[b.name]);
          const newInverses = oMesh.skeleton.boneInverses.map((inv) => inv.clone());
          const newSkel = new THREE.Skeleton(newBones, newInverses);
          cMesh.bind(newSkel, oMesh.bindMatrix.clone());
        }
      });

      return { root: clone, bones: cloneBones };
    }

    /**
     * Spawn 9 precision-aligned companion humanoids behind/beside the hero on Slide 1
     * (10 humanoids total in crisp UBTECH-style military columns receding into white depth fog!)
     */
    _buildFormationSquad(sourceRoot) {
      // Crisp 2-column × 6-row UBTECH-style receding factory formation (12 humanoids total!)
      // Seen at diagonal angle (rRotY = -0.62), every single robot's head & chest steps cleanly across the right stage!
      const slots = [
        // Lead diagonal column (hero at [0, 0] + 5 directly behind along -Z)
        [ 0.00, -0.95],
        [ 0.00, -1.90],
        [ 0.00, -2.85],
        [ 0.00, -3.80],
        [ 0.00, -4.75],
        // Second parallel column behind-left (peeking cleanly between the shoulder gaps, 100% clear of left Cover text!)
        [-0.86, -1.45],
        [-0.86, -2.40],
        [-0.86, -3.35],
        [-0.86, -4.30],
        [-0.86, -5.25],
        // Third outer depth column on far-right
        [ 0.86, -1.35],
      ];

      slots.forEach(([ox, oz]) => {
        const holder = new THREE.Group();
        holder.position.set(ox, 0, oz);
        const pivot = new THREE.Group();
        pivot.position.set(0, PIVOT_H, 0);
        holder.add(pivot);

        const cloned = this._cloneSkinnedRoot(sourceRoot);
        cloned.root.position.set(0, -PIVOT_H, 0);
        pivot.add(cloned.root);

        this.squadGroup.add(holder);
        this.squadClones.push({ holder, pivot, bones: cloned.bones, baseX: ox, baseZ: oz });
      });
    }

    _setupLoadedGLTF(gltf) {
      const root = gltf.scene;
      this.modelRoot.add(root);

      const savedPos = this.robot.position.clone();
      const savedRotY = this.robot.rotation.y;
      this.robot.position.set(0, 0, 0);
      this.robot.rotation.set(0, 0, 0);
      this.bodyPivot.position.set(0, PIVOT_H, 0);
      this.bodyPivot.rotation.set(0, 0, 0);
      this.robot.updateMatrixWorld(true);

      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!m) return;
            if (m.name === 'WhiteArmor') {
              m.envMapIntensity = 1.05;
              m.side = THREE.DoubleSide;
            } else if (m.name === 'PianoVisor') {
              m.envMapIntensity = 1.65;
            } else if (m.name === 'Chrome') {
              m.envMapIntensity = 1.45;
            } else if (m.name === 'Gunmetal') {
              m.envMapIntensity = 1.25;
            } else if (m.name === 'CyanLED') {
              this.matCyanRim = m;
              m.emissiveIntensity = 1.95;
            } else {
              m.envMapIntensity = 0.95;
            }
          });
        }
        if (obj.isBone) {
          this.bones[obj.name] = obj;
        }
      });

      // Build synchronized Slide 1 formation BEFORE attaching hero-only tools!
      this._buildFormationSquad(root);

      Object.keys(this.bones).forEach((name) => {
        const bone = this.bones[name];
        const wRest = new THREE.Quaternion();
        const pRest = new THREE.Quaternion();
        bone.getWorldQuaternion(wRest);
        if (bone.parent) bone.parent.getWorldQuaternion(pRest);
        this.boneRest[name] = {
          wRest,
          pRestInv: pRest.clone().invert(),
          wRestInv: wRest.clone().invert(),
          localRest: bone.quaternion.clone()
        };
        this.boneEulerCur[name] = [0, 0, 0];
      });

      const mountOnBone = (boneName, child, charOffset) => {
        const bone = this.bones[boneName];
        const rest = this.boneRest[boneName];
        if (!bone || !rest) return;
        const anchor = new THREE.Group();
        const localPos = new THREE.Vector3(...charOffset).applyQuaternion(rest.wRestInv);
        anchor.position.copy(localPos);
        anchor.quaternion.copy(rest.wRestInv);
        anchor.add(child);
        bone.add(anchor);
      };

      mountOnBone('Head', this.brainHalo, [0, 0.118, 0.015]);
      mountOnBone('Shoulder_R', this.bodyHalo, [0, 0.0, 0.065]);
      mountOnBone('Wrist_R', this.handPrismGroup, [-0.048, -0.106, 0.008]);
      mountOnBone('Wrist_R', this.weldTorchGroup, [-0.022, -0.088, 0.006]);
      mountOnBone('Wrist_R', this.torqueWrenchGroup, [-0.022, -0.072, 0.005]);

      // Exact inner-palm markers for true bone-locked two-handed Slide 4 logistics crate carrying!
      mountOnBone('Wrist_L', this.palmMarkerL, [ 0.026, -0.085, 0.005]);
      mountOnBone('Wrist_R', this.palmMarkerR, [-0.026, -0.085, 0.005]);

      this.robot.position.copy(savedPos);
      this.robot.rotation.y = savedRotY;
      this.rigReady = true;
    }

    _setBoneRot(name, target, damp) {
      const bone = this.bones[name];
      const rest = this.boneRest[name];
      if (!bone || !rest) return;
      const cur = this.boneEulerCur[name];
      cur[0] = lerp(cur[0], target[0], damp);
      cur[1] = lerp(cur[1], target[1], damp);
      cur[2] = lerp(cur[2], target[2], damp);

      this._tmpEuler.set(cur[0], cur[1], cur[2], 'XYZ');
      this._tmpQChar.setFromEuler(this._tmpEuler);
      this._tmpQLoc.copy(rest.pRestInv).multiply(this._tmpQChar).multiply(rest.wRest);
      bone.quaternion.copy(this._tmpQLoc);
    }

    _syncSquadToHero() {
      if (!this.squadGroup.visible) return;
      const boneNames = Object.keys(this.bones);
      for (let i = 0; i < this.squadClones.length; i++) {
        const sc = this.squadClones[i];
        sc.pivot.position.copy(this.bodyPivot.position);
        sc.pivot.rotation.copy(this.bodyPivot.rotation);
        for (let b = 0; b < boneNames.length; b++) {
          const bn = boneNames[b];
          if (sc.bones[bn]) sc.bones[bn].quaternion.copy(this.bones[bn].quaternion);
        }
      }
    }

    _buildIndustrialProps() {
      const matSteelDark = new THREE.MeshStandardMaterial({ color: 0x262a2f, metalness: 0.72, roughness: 0.34 });
      const matSteelMid  = new THREE.MeshStandardMaterial({ color: 0x4c5258, metalness: 0.65, roughness: 0.36 });
      const matAlum      = new THREE.MeshStandardMaterial({ color: 0xbac2c8, metalness: 0.85, roughness: 0.24 });
      const matCrate     = new THREE.MeshStandardMaterial({ color: 0x353b42, metalness: 0.22, roughness: 0.56 });
      const matTire      = new THREE.MeshStandardMaterial({ color: 0x181a1d, metalness: 0.08, roughness: 0.76 });
      const matGreenTag  = new THREE.MeshStandardMaterial({ color: 0x008738, metalness: 0.20, roughness: 0.38 });
      const matCyanGlow  = new THREE.MeshBasicMaterial({ color: 0x3cf4ff, transparent: true, opacity: 0.90 });

      const addBox = (parent, w, h, d, mat, pos, rot = [0, 0, 0]) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(...pos);
        m.rotation.set(...rot);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        return m;
      };

      const addTableFrame = (parent, w, h, d, zPos) => {
        addBox(parent, w, 0.042, d, matSteelDark, [0, h, zPos]);
        addBox(parent, w - 0.04, 0.018, d - 0.04, matSteelMid, [0, h * 0.26, zPos]);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
          addBox(parent, 0.036, h, 0.036, matSteelMid, [sx * (w / 2 - 0.035), h / 2, zPos + sz * (d / 2 - 0.035)]);
        });
      };

      // ---- FLOOR CALIBRATION RINGS (hidden on Slide 1 formation so marching floor stays sleek!) ----
      this.fieldGroup = new THREE.Group();
      this.robot.add(this.fieldGroup);
      this.fieldRings = [];
      [0.44, 0.70, 0.96].forEach((rad, i) => {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(rad - 0.004, rad, 72),
          new THREE.MeshBasicMaterial({
            color: i === 0 ? 0x008738 : (i === 1 ? 0x2de6eb : 0xc5cec9),
            transparent: true,
            opacity: i === 0 ? 0.34 : 0.22,
            side: THREE.DoubleSide,
            depthWrite: false
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.003 + i * 0.001;
        this.fieldGroup.add(ring);
        this.fieldRings.push(ring);
      });
      this.radarSweep = new THREE.Mesh(
        new THREE.RingGeometry(0.16, 0.94, 48, 1, 0, Math.PI * 0.30),
        new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
      );
      this.radarSweep.rotation.x = -Math.PI / 2;
      this.radarSweep.position.y = 0.005;
      this.fieldGroup.add(this.radarSweep);

      // ---- SLIDE 1 MARCHING FLOOR GUIDANCE LINES (subtle factory production floor lanes under squad!) ----
      this.propMarchFloor = new THREE.Group();
      this.robot.add(this.propMarchFloor);
      [-1.08, -0.36, 0.36, 1.08, 1.80].forEach((lx) => {
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(0.016, 6.0),
          new THREE.MeshBasicMaterial({ color: 0xd0dad4, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
        );
        line.rotation.x = -Math.PI / 2;
        line.position.set(lx, 0.003, -1.5);
        this.propMarchFloor.add(line);
      });

      // ---- SLIDE 3 PROP: SHIPYARD STEEL PLATE WELDING & AI MARKING STATION ----
      this.propWelding = new THREE.Group();
      this.robot.add(this.propWelding);
      addTableFrame(this.propWelding, 0.88, 0.78, 0.46, 0.52);
      // Inclined thick shipyard steel hull plate right underneath downward-aimed welding torch!
      addBox(this.propWelding, 0.66, 0.026, 0.36, matSteelMid, [0, 0.89, 0.52], [0.28, 0, 0]);
      addBox(this.propWelding, 0.52, 0.008, 0.012, matAlum, [0, 0.908, 0.52], [0.28, 0, 0]);
      this.weldGlowBead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), matCyanGlow);
      this.weldGlowBead.position.set(0, 0.92, 0.52);
      this.propWelding.add(this.weldGlowBead);
      const scanFrame = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 0.30, 6, 3),
        new THREE.MeshBasicMaterial({ color: 0x008738, wireframe: true, transparent: true, opacity: 0.34 })
      );
      scanFrame.position.set(0, 0.925, 0.51);
      scanFrame.rotation.x = -Math.PI / 2 + 0.28;
      this.propWelding.add(scanFrame);
      this.propWelding.visible = false;

      // ---- SLIDE 4 PROP: SMART LOGISTICS CONVEYOR & HAND-LOCKED CARGO TOTE ----
      this.propLogistics = new THREE.Group();
      this.robot.add(this.propLogistics);
      addTableFrame(this.propLogistics, 0.66, 0.72, 0.44, 0.62);
      for (let r = -3; r <= 3; r++) {
        const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.40, 14), matAlum);
        roller.rotation.x = Math.PI / 2;
        roller.position.set(r * 0.088, 0.755, 0.62);
        this.propLogistics.add(roller);
      }
      const buildCrate = (parent, pos, width = 0.32) => {
        const g = new THREE.Group();
        g.position.set(...pos);
        addBox(g, width, 0.20, 0.24, matCrate, [0, 0, 0]);
        addBox(g, width + 0.012, 0.022, 0.252, matSteelDark, [0, 0.095, 0]);
        // Recessed hand-grip notches on left & right walls + Daegu green shipping label!
        addBox(g, 0.010, 0.055, 0.09, matAlum, [-width / 2 - 0.002, 0.01, 0]);
        addBox(g, 0.010, 0.055, 0.09, matAlum, [ width / 2 + 0.002, 0.01, 0]);
        addBox(g, 0.11, 0.044, 0.244, matGreenTag, [0, 0.01, 0]);
        parent.add(g);
        return g;
      };
      // Stacked static totes on pallet beside conveyor
      buildCrate(this.propLogistics, [-0.56, 0.14, 0.46], 0.32);
      buildCrate(this.propLogistics, [-0.56, 0.36, 0.46], 0.32);
      addBox(this.propLogistics, 0.44, 0.04, 0.38, matSteelDark, [-0.56, 0.02, 0.46]);
      // Active cargo tote — dynamically LOCKED directly between Wrist_L & Wrist_R palms (1:1 exact span!)
      this.activeCrateWidth = 0.385;
      this.activeCrate = buildCrate(this.propLogistics, [0.0, 0.88, 0.48], this.activeCrateWidth);
      this.propLogistics.visible = false;

      // ---- SLIDE 5 WALK PROP: INDUSTRIAL FACTORY SAFETY LANE MARKINGS ----
      this.propFactoryLane = new THREE.Group();
      this.robot.add(this.propFactoryLane);
      [-0.42, 0.42].forEach((lx) => {
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(0.028, 2.2),
          new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
        );
        line.rotation.x = -Math.PI / 2;
        line.position.set(lx, 0.004, 0);
        this.propFactoryLane.add(line);
      });
      this.propFactoryLane.visible = false;

      // ---- SLIDE 6 PROP: VLA INDUSTRIAL PRECISION WORKCELL & UNEVEN PROVING PAD ----
      this.propWorkcell = new THREE.Group();
      this.robot.add(this.propWorkcell);
      addTableFrame(this.propWorkcell, 0.78, 0.86, 0.42, 0.56);
      addBox(this.propWorkcell, 0.44, 0.022, 0.28, matGreenTag, [0, 0.892, 0.56]);
      addBox(this.propWorkcell, 0.12, 0.065, 0.12, matAlum, [-0.10, 0.935, 0.56]);
      addBox(this.propWorkcell, 0.14, 0.045, 0.10, matSteelDark, [0.10, 0.925, 0.56]);
      addBox(this.propWorkcell, 0.28, 0.045, 0.38, matSteelMid, [-0.14, 0.022, 0.05]);
      addBox(this.propWorkcell, 0.28, 0.028, 0.38, matSteelDark, [ 0.16, 0.014, -0.02]);
      this.propWorkcell.visible = false;

      // ---- SLIDE 7 B2B PROP: AUTOMOTIVE EV BATTERY / CHASSIS ASSEMBLY LINE ----
      this.propAutoLine = new THREE.Group();
      this.robot.add(this.propAutoLine);
      addTableFrame(this.propAutoLine, 0.92, 0.80, 0.50, 0.54);
      addBox(this.propAutoLine, 0.78, 0.075, 0.40, matSteelDark, [0, 0.86, 0.54]);
      for (let c = -2; c <= 2; c++) {
        addBox(this.propAutoLine, 0.115, 0.055, 0.32, matAlum, [c * 0.145, 0.905, 0.54]);
        addBox(this.propAutoLine, 0.028, 0.012, 0.32, matGreenTag, [c * 0.145, 0.938, 0.54]);
      }
      this.propAutoLine.visible = false;

      // ---- SLIDE 7 B2C PROP: MINIMAL SMART HOME CARE SERVICE COUNTER ----
      this.propHomeService = new THREE.Group();
      this.robot.add(this.propHomeService);
      addBox(this.propHomeService, 0.82, 0.80, 0.44, new THREE.MeshStandardMaterial({ color: 0xe6e8e9, roughness: 0.65 }), [0, 0.40, 0.54]);
      addBox(this.propHomeService, 0.86, 0.035, 0.48, matSteelMid, [0, 0.815, 0.54]);
      addBox(this.propHomeService, 0.38, 0.016, 0.26, matSteelDark, [0, 0.842, 0.52]);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.11, 20), matAlum);
      cup.position.set(-0.08, 0.905, 0.52);
      this.propHomeService.add(cup);
      const cup2 = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.085, 20), matGreenTag);
      cup2.position.set(0.07, 0.892, 0.52);
      this.propHomeService.add(cup2);
      this.propHomeService.visible = false;

      // ---- SLIDE 8 PROP: DAEGU MOBILITY — EV WHEEL HUB & AXLE ASSEMBLY FIXTURE + 5-INDUSTRY HALO ----
      // Unmistakable automotive/mobility factory action: vertical EV wheel hub + 5 lug bolts + green brake caliper!
      this.orbitProp = new THREE.Group();
      this.robot.add(this.orbitProp);

      // Heavy dark-steel automotive axle mounting stand right in front of robot
      addBox(this.orbitProp, 0.42, 0.04, 0.42, matSteelDark, [0.12, 0.02, 0.72]);
      addBox(this.orbitProp, 0.11, 1.06, 0.11, matSteelMid, [0.12, 0.55, 0.76]);
      addBox(this.orbitProp, 0.14, 0.16, 0.18, matSteelDark, [0.12, 1.08, 0.70]);

      // Detailed EV Wheel + Tire + 5-Spoke Alloy Rim + 5 Chrome Lug Bolts + Daegu Green Caliper!
      this.evWheelHub = new THREE.Group();
      this.evWheelHub.position.set(0.12, 1.08, 0.60);
      this.orbitProp.add(this.evWheelHub);

      // Tire outer ring (facing the robot along -Z!)
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.072, 16, 36), matTire);
      tire.castShadow = true;
      this.evWheelHub.add(tire);
      // Alloy inner rim barrel & brake rotor disc
      const rimBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.11, 28, 1, true), matSteelMid);
      rimBarrel.rotation.x = Math.PI / 2;
      this.evWheelHub.add(rimBarrel);
      const brakeDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.022, 24), matAlum);
      brakeDisc.rotation.x = Math.PI / 2;
      brakeDisc.position.z = 0.01;
      this.evWheelHub.add(brakeDisc);
      // Daegu-green performance EV brake caliper!
      addBox(this.evWheelHub, 0.065, 0.13, 0.052, matGreenTag, [-0.125, 0.04, -0.015]);
      // 5 sleek alloy spokes
      for (let sp = 0; sp < 5; sp++) {
        const ang = (sp / 5) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.18, 0.022), matSteelDark);
        spoke.position.set(Math.sin(ang) * 0.09, Math.cos(ang) * 0.09, -0.032);
        spoke.rotation.z = -ang;
        this.evWheelHub.add(spoke);
      }
      // Center hub cap + 5 gleaming chrome lug nuts arranged in exact bolt circle!
      const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.060, 0.055, 20), matSteelDark);
      centerHub.rotation.x = Math.PI / 2;
      centerHub.position.z = -0.032;
      this.evWheelHub.add(centerHub);
      this.evLugBolts = [];
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2;
        const bx = Math.sin(ang) * 0.042;
        const by = Math.cos(ang) * 0.042;
        const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.026, 6), matAlum);
        nut.rotation.x = Math.PI / 2;
        nut.position.set(bx, by, -0.058);
        this.evWheelHub.add(nut);
        this.evLugBolts.push(nut);
      }
      // Green torque-confirmation ring pulsing around hub when wrench fastens!
      this.torqueOkRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.088, 0.005, 10, 32),
        new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.7 })
      );
      this.torqueOkRing.position.z = -0.062;
      this.evWheelHub.add(this.torqueOkRing);

      // Subtle 5-Industry Orbital Halo behind the mobility workcell
      this.orbitHalo = new THREE.Group();
      this.orbitHalo.position.set(0, 1.06, -0.05);
      this.orbitProp.add(this.orbitHalo);
      const o1 = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.0036, 10, 72), new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.34 }));
      o1.rotation.set(Math.PI * 0.44, 0.22, 0);
      this.orbitHalo.add(o1);
      this.orbitNodes = [];
      for (let i = 0; i < 5; i++) {
        const node = new THREE.Mesh(
          new THREE.OctahedronGeometry(i < 2 ? 0.036 : 0.026, 0),
          new THREE.MeshStandardMaterial({ color: i < 2 ? 0x008738 : 0x22262b, metalness: 0.55, roughness: 0.25 })
        );
        this.orbitHalo.add(node);
        this.orbitNodes.push({ mesh: node, angle: (i / 5) * Math.PI * 2, radius: 0.86, tilt: 0.22 });
      }
      this.orbitProp.visible = false;

      // ---- SLIDE 9 PROP: NATIONAL ROBOT TEST FIELD PROVING GRID + OBSTACLE RAMP ----
      this.testFieldProp = new THREE.Group();
      this.robot.add(this.testFieldProp);
      const gridHelper = new THREE.GridHelper(2.6, 10, 0x008738, 0xd4dcd6);
      gridHelper.position.y = 0.004;
      gridHelper.material.transparent = true;
      gridHelper.material.opacity = 0.62;
      this.testFieldProp.add(gridHelper);
      addBox(this.testFieldProp, 0.82, 0.065, 0.34, matSteelMid, [0, 0.032, 0.56]);
      addBox(this.testFieldProp, 0.82, 0.012, 0.03, matGreenTag, [0, 0.068, 0.40]);
      [-0.54, 0.54].forEach((bx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.52, 14), matSteelDark);
        post.position.set(bx, 0.26, 0.56);
        this.testFieldProp.add(post);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 14), matGreenTag);
        cap.position.set(bx, 0.50, 0.56);
        this.testFieldProp.add(cap);
      });
      this.testPulse = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.255, 64),
        new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
      );
      this.testPulse.rotation.x = -Math.PI / 2;
      this.testPulse.position.y = 0.008;
      this.testFieldProp.add(this.testPulse);
      this.testFieldProp.visible = false;

      // ---- SLIDE 10 PROP: CES 2027 INDUSTRIAL QC & ACTUATOR DIAGNOSTIC RIG ----
      this.propQcRig = new THREE.Group();
      this.robot.add(this.propQcRig);
      addTableFrame(this.propQcRig, 0.72, 0.84, 0.40, 0.54);
      addBox(this.propQcRig, 0.032, 0.52, 0.032, matSteelMid, [-0.28, 1.12, 0.54]);
      addBox(this.propQcRig, 0.032, 0.52, 0.032, matSteelMid, [ 0.28, 1.12, 0.54]);
      addBox(this.propQcRig, 0.60, 0.036, 0.045, matSteelDark, [0, 1.38, 0.54]);
      const qcUnit = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 20), matAlum);
      qcUnit.position.set(0, 0.93, 0.54);
      this.propQcRig.add(qcUnit);
      this.qcLaserBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.005, 0.005),
        new THREE.MeshBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.85 })
      );
      this.qcLaserBar.position.set(0, 1.12, 0.54);
      this.propQcRig.add(this.qcLaserBar);
      this.propQcRig.visible = false;
    }

    _buildNeuralSynapseField() {
      const count = 68;
      this.neuronData = [];
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const x = (Math.random() - 0.5) * 9.5;
        const y = Math.random() * 4.2 - 0.2;
        const z = -1.6 - Math.random() * 4.5;
        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
        this.neuronData.push({ bx: x, by: y, bz: z, phase: Math.random() * Math.PI * 2, speed: 0.35 + Math.random() * 0.45 });
      }

      this.neuronGeo = new THREE.BufferGeometry();
      this.neuronGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.neuronPoints = new THREE.Points(
        this.neuronGeo,
        new THREE.PointsMaterial({ color: 0x008738, size: 0.042, transparent: true, opacity: 0.30, depthWrite: false })
      );
      this.scene.add(this.neuronPoints);

      const maxEdges = count * 5;
      this.synapsePositions = new Float32Array(maxEdges * 6);
      this.synapseGeo = new THREE.BufferGeometry();
      this.synapseGeo.setAttribute('position', new THREE.BufferAttribute(this.synapsePositions, 3));
      this.synapseGeo.setDrawRange(0, 0);
      this.synapseLines = new THREE.LineSegments(
        this.synapseGeo,
        new THREE.LineBasicMaterial({ color: 0x008738, transparent: true, opacity: 0.11, depthWrite: false })
      );
      this.scene.add(this.synapseLines);
    }

    _updateNeuralField(t) {
      const posAttr = this.neuronGeo.attributes.position;
      const arr = posAttr.array;
      const n = this.neuronData.length;
      const mx = this.mouse.x * 2.6;
      const my = 1.4 - this.mouse.y * 1.4;

      for (let i = 0; i < n; i++) {
        const d = this.neuronData[i];
        let x = d.bx + Math.sin(t * d.speed + d.phase) * 0.14;
        let y = d.by + Math.cos(t * d.speed * 0.8 + d.phase) * 0.11;
        const dx = x - mx, dy = y - my;
        const distSq = dx * dx + dy * dy;
        if (distSq < 2.2) {
          const push = (1 - distSq / 2.2) * 0.22;
          x += dx * push; y += dy * push;
        }
        arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = d.bz;
      }
      posAttr.needsUpdate = true;

      let ptr = 0;
      const maxDistSq = 1.65 * 1.65;
      const maxVerts = this.synapsePositions.length / 3;
      for (let i = 0; i < n; i++) {
        const ax = arr[i * 3], ay = arr[i * 3 + 1], az = arr[i * 3 + 2];
        for (let j = i + 1; j < n; j++) {
          const bx = arr[j * 3], by = arr[j * 3 + 1], bz = arr[j * 3 + 2];
          const d2 = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2;
          if (d2 < maxDistSq && ptr + 6 <= maxVerts * 3) {
            this.synapsePositions[ptr++] = ax; this.synapsePositions[ptr++] = ay; this.synapsePositions[ptr++] = az;
            this.synapsePositions[ptr++] = bx; this.synapsePositions[ptr++] = by; this.synapsePositions[ptr++] = bz;
          }
        }
      }
      this.synapseGeo.setDrawRange(0, ptr / 3);
      this.synapseGeo.attributes.position.needsUpdate = true;
    }

    _aspectScale() {
      const ar = window.innerWidth / Math.max(1, window.innerHeight);
      if (ar < 1.0) return 0.22;
      if (ar < 1.35) return 0.72;
      return 1.0;
    }

    /**
     * Rebalanced Camera & Stage Keyframes:
     * - Slide 1: Dramatic diagonal formation view of 12 synchronized humanoids filling the right half!
     * - Slides 3, 5, 7, 9, 10, 11: Robot shifted cleanly RIGHT (eliminating excess right whitespace!)
     */
    _getSlideKeyframe(idx) {
      const sx = this._aspectScale();
      const keyframes = [
        // 0: S01 Cover — 12-Humanoid Synchronized Army Formation (UBTECH-style diagonal receding line!)
        { rPos: [0.68 * sx, 0, 0.55],   rRotY: -0.62, cPos: [0.05, 1.38, 3.65],  cLook: [0.04 * sx, 1.04, -0.25] },
        // 1: S02 PAC 2026 Gallery — ROBOT HIDDEN!
        { rPos: [-2.80 * sx, 0, -2.5],  rRotY: 0.46,  cPos: [0.0, 1.18, 3.80],   cLook: [0.0, 0.94, 0] },
        // 2: S03 Paradigm Shift — Shifted RIGHT cleanly (eliminates right margin!) + Welding station
        { rPos: [1.38 * sx, 0, -0.06],  rRotY: -0.54, cPos: [-0.02, 1.24, 3.55], cLook: [0.04 * sx, 0.90, 0.12] },
        // 3: S04 100T Market — Left Stage Smart Logistics Box Pick & Carry
        { rPos: [-1.18 * sx, 0, -0.10], rRotY: 0.52,  cPos: [-0.04, 1.24, 3.65], cLook: [-0.08 * sx, 0.88, 0.12] },
        // 4: S05 CES 2026->2027 — Shifted RIGHT cleanly for both Walk & 5-Finger Precision Stator Closeup!
        this.subFocus.s5 === 'walk'
          ? { rPos: [1.30 * sx, 0, 0],  rRotY: -0.50, cPos: [-0.02, 1.12, 3.50], cLook: [0.02 * sx, 0.88, 0] }
          : { rPos: [0.72 * sx, 0, 0],  rRotY: -0.24, cPos: [0.30 * sx, 1.34, 1.64], cLook: [0.34 * sx, 1.28, 0.54] },
        // 5: S06 3 Pillars — Left Stage VLA Workcell
        this._getSlide6Keyframe(sx),
        // 6: S07 Players — Shifted RIGHT cleanly (eliminates right margin!) + EV Battery / Home Counter
        { rPos: [1.40 * sx, 0, -0.08],  rRotY: -0.52, cPos: [-0.02, 1.24, 3.60], cLook: [0.04 * sx, 0.90, 0.12] },
        // 7: S08 Daegu 5 New Industries — Left Stage EV Wheel Hub Pneumatic Torque Bolting!
        { rPos: [-1.22 * sx, 0, -0.08], rRotY: 0.58,  cPos: [-0.02, 1.24, 3.60], cLook: [-0.04 * sx, 0.92, 0.16] },
        // 8: S09 National Robot Test Field — Shifted RIGHT cleanly!
        { rPos: [1.38 * sx, 0, -0.10],  rRotY: -0.44, cPos: [0.04, 2.38, 3.70],  cLook: [0.04 * sx, 0.68, 0.08] },
        // 9: S10 Missions — Shifted RIGHT cleanly!
        { rPos: [1.48 * sx, 0, -0.08],  rRotY: -0.50, cPos: [0.02, 1.24, 3.65],  cLook: [0.06 * sx, 0.92, 0.12] },
        // 10: S11 Closing — Scaled down slightly with generous headroom so waving hand stays 100% inside frame!
        { rPos: [1.38 * sx, 0, -0.10],  rRotY: -0.32, cPos: [-0.02, 1.24, 4.25], cLook: [0.00, 1.04, 0] },
      ];
      return keyframes[clamp(idx, 0, keyframes.length - 1)];
    }

    _getSlide6Keyframe(sx) {
      const f = this.subFocus.s6;
      if (f === 'brain') {
        return { rPos: [-1.04 * sx, 0, 0], rRotY: 0.36, cPos: [-0.24 * sx, 1.62, 1.68], cLook: [-0.40 * sx, 1.54, 0] };
      }
      if (f === 'body') {
        return { rPos: [-1.04 * sx, 0, 0], rRotY: 0.38, cPos: [-0.14 * sx, 1.20, 2.04], cLook: [-0.20 * sx, 1.12, 0.14] };
      }
      if (f === 'field') {
        return { rPos: [-1.04 * sx, 0, 0], rRotY: 0.32, cPos: [-0.04 * sx, 1.48, 2.75], cLook: [-0.15 * sx, 0.30, 0.04] };
      }
      return { rPos: [-1.14 * sx, 0, -0.06], rRotY: 0.44, cPos: [-0.02, 1.22, 3.60], cLook: [-0.06 * sx, 0.90, 0.12] };
    }

    /**
     * Full Dynamic Industrial & Formation Choreography
     */
    _animateRig(t, slideIdx, dt) {
      if (!this.rigReady) return;
      const damp = 1 - Math.exp(-10.0 * dt);

      let pivY = PIVOT_H, pivX = 0.0, pivZ = 0.0;
      let spineX = 0, spineY = 0;
      let headX = 0, headY = this.mouse.x * 0.20;

      let shL = [0.04, 0, -0.05], elL = [-0.22, 0, 0], wrL = [0, 0, 0];
      let shR = [0.04, 0,  0.05], elR = [-0.22, 0, 0], wrR = [0, 0, 0];
      let curlL = 0.22, curlR = 0.22;

      let hipL = [0, 0, -0.02], kneeL = [0.03, 0, 0], ankL = [-0.02, 0, 0];
      let hipR = [0, 0,  0.02], kneeR = [0.03, 0, 0], ankR = [-0.02, 0, 0];

      let cyanIntensity = 1.95;
      let brainHaloOp = 0.0;
      let bodyHaloOp = 0.0;

      // ---- SLIDE 01 (COVER): SYNCHRONIZED 12-HUMANOID FORMATION — UNISON HEAD-TURNS & PRECISION MARCH! ----
      if (slideIdx === 0) {
        const cycle = this.slideTime % 7.2;
        cyanIntensity = 2.3 + Math.sin(t * 3.5) * 0.35;

        if (cycle < 1.15) {
          // Crisp military attention -> ALL 12 robots snap-turn heads LEFT in razor unison!
          const u = smoothstep(clamp(cycle / 0.42, 0, 1));
          headY = lerp(0.0, 0.62, u);
          shL = [0.02, 0, -0.04]; elL = [-0.14, 0, 0];
          shR = [0.02, 0,  0.04]; elR = [-0.14, 0, 0];
        } else if (cycle < 2.30) {
          // ALL 12 robots snap-turn heads RIGHT in unison!
          const u = smoothstep(clamp((cycle - 1.15) / 0.45, 0, 1));
          headY = lerp(0.62, -0.62, u);
          shL = [0.02, 0, -0.04]; elL = [-0.14, 0, 0];
          shR = [0.02, 0,  0.04]; elR = [-0.14, 0, 0];
        } else if (cycle < 3.05) {
          // ALL 12 robots snap heads STRAIGHT FORWARD & lock gaze on viewer!
          const u = smoothstep(clamp((cycle - 2.30) / 0.38, 0, 1));
          headY = lerp(-0.62, 0.0, u);
          spineX = 0.05 * u;
          shL = [0.02, 0, -0.04]; elL = [-0.18, 0, 0];
          shR = [0.02, 0,  0.04]; elR = [-0.18, 0, 0];
          cyanIntensity = 2.9;
        } else {
          // SYNCHRONIZED PRECISION FORMATION MARCH (crisp rhythmic strides in unison!)
          const mTime = cycle - 3.05; // 4.15s = ~3 full crisp stride cycles
          const fade = Math.min(1, mTime / 0.35) * Math.min(1, (4.15 - mTime) / 0.35);
          const w = mTime * 4.55;
          pivY = PIVOT_H - 0.025 * fade + Math.abs(Math.sin(w)) * 0.055 * fade;
          spineX = 0.07 * fade;
          spineY = Math.sin(w) * 0.09 * fade;
          headY = -spineY * 0.7; // eyes locked dead straight forward while shoulders march!
          hipL = [Math.sin(w) * 0.46 * fade, 0, -0.02];
          kneeL = [Math.max(0.03, -Math.cos(w) * 0.68 * fade), 0, 0];
          ankL = [(-hipL[0] * 0.42 - kneeL[0] * 0.34), 0, 0];
          hipR = [-Math.sin(w) * 0.46 * fade, 0, 0.02];
          kneeR = [Math.max(0.03, Math.cos(w) * 0.68 * fade), 0, 0];
          ankR = [(-hipR[0] * 0.42 - kneeR[0] * 0.34), 0, 0];
          shL = [-Math.sin(w) * 0.42 * fade, 0, -0.06];
          elL = [(-0.22 - Math.max(0, Math.sin(w)) * 0.38) * fade - 0.14 * (1 - fade), 0, 0];
          shR = [ Math.sin(w) * 0.42 * fade, 0,  0.06];
          elR = [(-0.22 - Math.max(0, -Math.sin(w)) * 0.38) * fade - 0.14 * (1 - fade), 0, 0];
          curlL = 0.32; curlR = 0.32;
        }

      // ---- SLIDE 03: SHIPYARD STEEL PLATE WELDING WITH DOWNWARD-AIMED TORCH! ----
      } else if (slideIdx === 2) {
        const w = t * 1.65;
        const sweep = Math.sin(w);
        pivY = PIVOT_H - 0.04;
        spineX = 0.20;
        spineY = sweep * 0.16;
        hipL = [-0.18, 0, -0.06]; kneeL = [0.34, 0, 0]; ankL = [-0.16, 0, 0];
        hipR = [-0.12, 0,  0.06]; kneeR = [0.24, 0, 0]; ankR = [-0.12, 0, 0];
        // Right forearm held cleanly above steel plate so downward-curved torch arc kisses right onto the glowing weld seam!
        shR = [-0.88 - Math.abs(sweep) * 0.04, -0.22 + sweep * 0.34, 0.08];
        elR = [-0.74 + Math.cos(w) * 0.05, 0, 0];
        wrR = [0.20, -0.10, 0.06];
        curlR = 0.85;
        // Left hand stabilizes steel plate on fixture
        shL = [-0.72, 0.24, -0.10];
        elL = [-0.64, 0, 0];
        wrL = [0.16, 0.18, -0.12];
        curlL = 0.44;
        headX = 0.36;
        headY = sweep * 0.22;
        cyanIntensity = 2.5 + Math.sin(t * 14) * 0.35;

      // ---- SLIDE 04: SMART LOGISTICS TWO-HANDED CRATE PICK & CARRY (BOX PHYSICALLY LOCKED TO PALMS!) ----
      } else if (slideIdx === 3) {
        const c = (t * 0.26) % 1.0; // smooth 3.85s pick -> lift -> pivot -> place -> return
        let lift = 0, turn = 0, crouch = 0;
        if (c < 0.25) {
          crouch = smoothstep(c / 0.25);
        } else if (c < 0.50) {
          const u = smoothstep((c - 0.25) / 0.25);
          crouch = 1 - u; lift = u;
        } else if (c < 0.75) {
          const u = smoothstep((c - 0.50) / 0.25);
          lift = 1 - u * 0.42; turn = -0.66 * u;
        } else {
          const u = smoothstep((c - 0.75) / 0.25);
          lift = 0.58 * (1 - u); turn = -0.66 * (1 - u);
        }
        pivY = PIVOT_H - 0.03 - crouch * 0.13;
        spineX = 0.12 + crouch * 0.18 - lift * 0.05;
        spineY = turn;
        hipL = [-0.14 - crouch * 0.38, 0, -0.06]; kneeL = [0.28 + crouch * 0.74, 0, 0]; ankL = [-0.14 - crouch * 0.36, 0, 0];
        hipR = [-0.14 - crouch * 0.38, 0,  0.06]; kneeR = [0.28 + crouch * 0.74, 0, 0]; ankR = [-0.14 - crouch * 0.36, 0, 0];
        // Both arms hold the cargo tote firmly between palms with exact parallel spacing!
        shL = [-0.58 - lift * 0.36 - crouch * 0.10,  0.10, -0.04];
        elL = [-0.88 - lift * 0.12, 0, 0];
        shR = [-0.58 - lift * 0.36 - crouch * 0.10, -0.10,  0.04];
        elR = [-0.88 - lift * 0.12, 0, 0];
        curlL = 0.62; curlR = 0.62;
        headX = 0.24 - lift * 0.10;
        headY = turn * 0.42;

      // ---- SLIDE 05: CES 2026 WALK -> CES 2027 5-FINGER PRECISION STATOR MANIPULATION ----
      } else if (slideIdx === 4) {
        if (this.subFocus.s5 === 'walk') {
          const w = t * 5.0;
          pivY = PIVOT_H - 0.04 + Math.abs(Math.sin(w)) * 0.072;
          hipL = [Math.sin(w) * 0.54, 0, -0.02];
          kneeL = [Math.max(0.06, -Math.cos(w) * 0.80), 0, 0];
          ankL = [-hipL[0] * 0.42 - kneeL[0] * 0.36, 0, 0];
          hipR = [-Math.sin(w) * 0.54, 0, 0.02];
          kneeR = [Math.max(0.06, Math.cos(w) * 0.80), 0, 0];
          ankR = [-hipR[0] * 0.42 - kneeR[0] * 0.36, 0, 0];
          shL = [-Math.sin(w) * 0.50, 0, -0.08]; elL = [-0.62 - Math.max(0, Math.sin(w)) * 0.28, 0, 0];
          shR = [ Math.sin(w) * 0.50, 0,  0.08]; elR = [-0.62 - Math.max(0, -Math.sin(w)) * 0.28, 0, 0];
          spineY = Math.sin(w) * 0.14;
          spineX = 0.10;
        } else {
          shR = [-1.02 + Math.sin(t * 1.4) * 0.04, -0.18 + Math.cos(t * 1.2) * 0.05, 0.10];
          elR = [-0.82 + Math.cos(t * 1.6) * 0.05, 0, 0];
          wrR = [0.08 + Math.sin(t * 1.8) * 0.14, -0.92 + Math.cos(t * 1.5) * 0.22, 0.16 + Math.sin(t * 1.3) * 0.12];
          curlR = 0.54 + Math.sin(t * 2.8) * 0.32;
          shL = [-0.42, 0.14, -0.10]; elL = [-0.72 + Math.sin(t * 2.0) * 0.10, 0, 0];
          headX = 0.16; headY = 0.16 + Math.sin(t * 1.4) * 0.08;
        }

      // ---- SLIDE 06: 3 PILLARS — VLA PRECISION WORKCELL ----
      } else if (slideIdx === 5) {
        const f = this.subFocus.s6;
        if (f === 'brain') {
          cyanIntensity = 3.2 + Math.sin(t * 5.0) * 0.65;
          brainHaloOp = 0.72;
          headY = Math.sin(t * 1.5) * 0.58;
          headX = 0.18 + Math.cos(t * 1.8) * 0.14;
          shL = [-0.62, 0.14, -0.10]; elL = [-0.82, 0, 0];
          shR = [-0.68, -0.14, 0.10]; elR = [-0.88, 0, 0];
          pivY = PIVOT_H + Math.sin(t * 2.4) * 0.014;
        } else if (f === 'body') {
          bodyHaloOp = 0.72;
          const w = t * 2.5;
          shR = [-0.86 + Math.sin(w) * 0.26, -0.14 + Math.cos(w) * 0.18, 0.18];
          elR = [-0.96 + Math.sin(w * 1.3) * 0.38, 0, 0];
          wrR = [Math.sin(w * 2) * 0.25, -0.65 + Math.cos(w * 1.5) * 0.35, 0.12];
          curlR = 0.45 + Math.sin(w * 2.4) * 0.35;
          shL = [-0.68 - Math.sin(w) * 0.18, 0.16, -0.14];
          elL = [-0.86 - Math.cos(w) * 0.22, 0, 0];
          spineY = Math.sin(w) * 0.14;
          headX = 0.22;
        } else if (f === 'field') {
          const w = t * 3.6;
          pivX = Math.sin(w * 0.5) * 0.12;
          pivY = PIVOT_H - 0.04 + Math.abs(Math.sin(w)) * 0.068;
          hipL = [-0.30 + Math.sin(w) * 0.30, 0, -0.06]; kneeL = [0.60 - Math.sin(w) * 0.28, 0, 0]; ankL = [-0.28, 0, 0];
          hipR = [-0.30 - Math.sin(w) * 0.30, 0,  0.06]; kneeR = [0.60 + Math.sin(w) * 0.28, 0, 0]; ankR = [-0.28, 0, 0];
          shL = [-0.35, 0, -0.28 - Math.sin(w) * 0.12]; elL = [-0.72, 0, 0];
          shR = [-0.35, 0,  0.28 + Math.sin(w) * 0.12]; elR = [-0.72, 0, 0];
        } else {
          const w = t * 2.2;
          pivY = PIVOT_H - 0.03;
          spineX = 0.16;
          spineY = Math.sin(w * 0.7) * 0.14;
          hipL = [-0.14, 0, -0.05]; kneeL = [0.28, 0, 0]; ankL = [-0.14, 0, 0];
          hipR = [-0.14, 0,  0.05]; kneeR = [0.28, 0, 0]; ankR = [-0.14, 0, 0];
          shL = [-0.74 + Math.sin(w) * 0.14,  0.18, -0.10]; elL = [-0.88 + Math.cos(w) * 0.16, 0, 0];
          shR = [-0.76 - Math.sin(w) * 0.14, -0.18,  0.10]; elR = [-0.86 - Math.cos(w) * 0.16, 0, 0];
          curlL = 0.52 + Math.sin(w) * 0.25; curlR = 0.52 - Math.sin(w) * 0.25;
          headX = 0.30; headY = Math.sin(w * 0.7) * 0.20;
        }

      // ---- SLIDE 07: B2B EV BATTERY ASSEMBLY <-> B2C SMART HOME CARE ----
      } else if (slideIdx === 6) {
        if (this.subFocus.s7 === 'b2b') {
          const w = t * 2.6;
          pivY = PIVOT_H - 0.04;
          spineY = Math.sin(w * 0.6) * 0.24;
          spineX = 0.18 + Math.abs(Math.cos(w)) * 0.05;
          hipL = [-0.16, 0, -0.06]; kneeL = [0.32, 0, 0]; ankL = [-0.16, 0, 0];
          hipR = [-0.16, 0,  0.06]; kneeR = [0.32, 0, 0]; ankR = [-0.16, 0, 0];
          shL = [-0.82 + Math.sin(w) * 0.18,  0.18, -0.10]; elL = [-0.84 + Math.cos(w) * 0.22, 0, 0];
          shR = [-0.84 - Math.sin(w) * 0.18, -0.18,  0.10]; elR = [-0.82 - Math.cos(w) * 0.22, 0, 0];
          wrR = [0.15, -0.45 + Math.sin(w * 2) * 0.35, 0];
          curlL = 0.65; curlR = 0.68;
          headX = 0.30; headY = spineY * 0.7;
        } else {
          const w = t * 1.8;
          pivY = PIVOT_H - 0.01 + Math.sin(w) * 0.02;
          spineX = 0.10 + Math.sin(w) * 0.05;
          shL = [-0.62 - Math.sin(w) * 0.16,  0.14, -0.12]; elL = [-0.88 + Math.sin(w) * 0.14, 0, 0];
          shR = [-0.68 - Math.cos(w) * 0.16, -0.14,  0.12]; elR = [-0.82 + Math.cos(w) * 0.16, 0, 0];
          wrL = [0.10,  0.40, 0]; wrR = [0.10, -0.40, 0];
          curlL = 0.42 + Math.cos(w) * 0.18; curlR = 0.48 + Math.sin(w) * 0.18;
          headX = 0.22; headY = Math.sin(w * 0.8) * 0.20;
        }

      // ---- SLIDE 08: DAEGU MOBILITY — EV WHEEL HUB PNEUMATIC TORQUE WRENCH LUG-BOLTING! ----
      } else if (slideIdx === 7) {
        // Cycles cleanly through the 5 wheel lug bolts (1.0s per lug bolt with pneumatic impact vibration!)
        const boltSlot = Math.floor(t * 0.95) % 5;
        const boltPhase = (t * 0.95) % 1.0;
        const ang = (boltSlot / 5) * Math.PI * 2;
        const bx = Math.sin(ang);
        const by = Math.cos(ang);
        // Pneumatic impact gun fastening pulse during middle of each lug-bolt cycle!
        const impactVib = (boltPhase > 0.32 && boltPhase < 0.78) ? Math.sin(t * 48) * 0.025 : 0;
        const pressIn = (boltPhase > 0.25 && boltPhase < 0.82) ? 0.10 : 0.0;

        pivY = PIVOT_H - 0.06;
        spineX = 0.16;
        spineY = -0.10 + bx * 0.08;
        // Solid wide factory assembly stance!
        hipL = [-0.22, 0, -0.07]; kneeL = [0.44, 0, 0]; ankL = [-0.22, 0, 0];
        hipR = [-0.20, 0,  0.07]; kneeR = [0.40, 0, 0]; ankR = [-0.20, 0, 0];
        // Right hand aims pneumatic torque wrench straight horizontally into each of the 5 lug bolts!
        shR = [-0.94 - by * 0.12 - pressIn, -0.26 + bx * 0.18, 0.10 + impactVib];
        elR = [-0.66 + by * 0.10 + pressIn * 0.6, 0, 0];
        wrR = [0.05, 0.0, impactVib * 2.0];
        curlR = 0.88;
        // Left hand firmly grips top/side of EV tire to brace against torque!
        shL = [-1.04, 0.22, -0.14];
        elL = [-0.52, 0, 0];
        wrL = [0.10, 0.25, 0];
        curlL = 0.62;
        headX = 0.26 - by * 0.06;
        headY = -0.08 + bx * 0.10;
        cyanIntensity = 2.4 + (impactVib !== 0 ? 0.6 : 0);

      // ---- SLIDE 09: NATIONAL ROBOT TEST FIELD — OBSTACLE TRAVERSAL ----
      } else if (slideIdx === 8) {
        const c = t % 3.6;
        if (c < 2.4) {
          const w = c * 5.4;
          pivY = PIVOT_H - 0.03 + Math.abs(Math.sin(w)) * 0.068;
          hipL = [Math.sin(w) * 0.50, 0, -0.03]; kneeL = [Math.max(0.06, -Math.cos(w) * 0.76), 0, 0];
          hipR = [-Math.sin(w) * 0.50, 0, 0.03]; kneeR = [Math.max(0.06, Math.cos(w) * 0.76), 0, 0];
          shL = [-Math.sin(w) * 0.44, 0, -0.12]; elL = [-0.68, 0, 0];
          shR = [ Math.sin(w) * 0.44, 0,  0.12]; elR = [-0.68, 0, 0];
          spineY = Math.sin(w) * 0.14;
        } else {
          const u = (c - 2.4) / 1.2;
          const arc = 4 * u * (1 - u);
          pivY = PIVOT_H - 0.04 + arc * 0.58;
          const tuck = Math.sin(u * Math.PI);
          hipL = [-0.95 * tuck, 0, -0.05]; kneeL = [1.65 * tuck, 0, 0];
          hipR = [-0.95 * tuck, 0,  0.05]; kneeR = [1.65 * tuck, 0, 0];
          shL = [-1.42 * tuck, 0, -0.24]; elL = [-0.65, 0, 0];
          shR = [-1.42 * tuck, 0,  0.24]; elR = [-0.65, 0, 0];
        }

      // ---- SLIDE 10: CES 2027 MISSIONS — LIVE INDUSTRIAL QC RIG DIAGNOSTICS ----
      } else if (slideIdx === 9) {
        const w = t * 2.2;
        pivY = PIVOT_H - 0.03;
        spineX = 0.14;
        spineY = Math.sin(w * 0.65) * 0.16;
        hipL = [-0.14, 0, -0.05]; kneeL = [0.28, 0, 0]; ankL = [-0.14, 0, 0];
        hipR = [-0.14, 0,  0.05]; kneeR = [0.28, 0, 0]; ankR = [-0.14, 0, 0];
        shR = [-0.84 + Math.sin(w) * 0.12, -0.20 + Math.cos(w) * 0.14, 0.10];
        elR = [-0.84 + Math.cos(w) * 0.16, 0, 0];
        wrR = [0.10, -0.55 + Math.sin(w * 1.5) * 0.30, 0];
        curlR = 0.58 + Math.sin(w * 2) * 0.25;
        shL = [-0.52, 0.18, -0.12]; elL = [-0.82, 0, 0];
        headX = 0.24; headY = Math.sin(w * 0.8) * 0.34;
        cyanIntensity = 2.7 + Math.sin(t * 4.5) * 0.45;

      // ---- SLIDE 11: CLOSING — COURTEOUS BOW & 5-FINGER SALUTE WAVE ----
      } else if (slideIdx === 10) {
        const c = t % 5.0;
        if (c < 1.1) {
          const u = c / 1.1;
          const arc = 4 * u * (1 - u);
          pivY = PIVOT_H - 0.02 + arc * 0.24;
          shL = [-1.65 * arc, 0, -0.35 * arc - 0.10]; elL = [-0.55, 0, 0];
          shR = [-1.65 * arc, 0,  0.35 * arc + 0.10]; elR = [-0.55, 0, 0];
          hipL = [-0.36 * arc, 0, -0.06]; kneeL = [0.68 * arc, 0, 0];
          hipR = [-0.36 * arc, 0,  0.06]; kneeR = [0.68 * arc, 0, 0];
        } else if (c < 2.3) {
          const u = Math.sin(((c - 1.1) / 1.2) * Math.PI);
          spineX = 0.40 * u;
          headX = 0.20 * u;
          shL = [0.12 * u, 0, -0.10]; elL = [-0.32, 0, 0];
          shR = [0.12 * u, 0,  0.10]; elR = [-0.32, 0, 0];
        } else {
          const w = t * 5.6;
          pivY = PIVOT_H - 0.01 + Math.sin(w * 0.5) * 0.022;
          shR = [-1.85, 0.16, 0.36 + Math.sin(w) * 0.18];
          elR = [-0.88 + Math.sin(w) * 0.22, 0, 0];
          wrR = [0, -1.25, Math.sin(w) * 0.20];
          curlR = 0.06;
          shL = [-0.15, 0, -0.12]; elL = [-0.35, 0, 0];
          headY = Math.sin(w * 0.5) * 0.18;
        }
        cyanIntensity = 2.4;
      }

      this.bodyPivot.position.x = lerp(this.bodyPivot.position.x, pivX, damp);
      this.bodyPivot.position.y = lerp(this.bodyPivot.position.y, pivY, damp);
      this.bodyPivot.position.z = lerp(this.bodyPivot.position.z, pivZ, damp);
      this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, 0, damp);
      this.bodyPivot.rotation.y = lerp(this.bodyPivot.rotation.y, 0, damp);

      this._setBoneRot('Spine', [spineX * 0.65, spineY * 0.65, 0], damp);
      this._setBoneRot('Chest', [spineX * 0.35, spineY * 0.35, 0], damp);
      this._setBoneRot('Neck',  [headX * 0.38,  headY * 0.38,  0], damp);
      this._setBoneRot('Head',  [headX * 0.62,  headY * 0.62,  0], damp);

      this._setBoneRot('Shoulder_L', shL, damp);
      this._setBoneRot('Elbow_L',    elL, damp);
      this._setBoneRot('Wrist_L',    wrL, damp);
      this._setBoneRot('Shoulder_R', shR, damp);
      this._setBoneRot('Elbow_R',    elR, damp);
      this._setBoneRot('Wrist_R',    wrR, damp);

      this._setBoneRot('Hip_L',   hipL,  damp);
      this._setBoneRot('Knee_L',  kneeL, damp);
      this._setBoneRot('Ankle_L', ankL,  damp);
      this._setBoneRot('Hip_R',   hipR,  damp);
      this._setBoneRot('Knee_R',  kneeR, damp);
      this._setBoneRot('Ankle_R', ankR,  damp);

      const curlHand = (side, amt) => {
        const s = side === 'R' ? 1 : -1;
        ['Index', 'Middle', 'Ring', 'Pinky'].forEach((fname, idx) => {
          const w = Math.sin(t * 2.5 + idx * 0.45) * 0.05;
          const a = clamp(amt + w, 0, 1.15);
          this._setBoneRot(`F_${fname}1_${side}`, [0, 0, -s * a * 0.92], damp);
          this._setBoneRot(`F_${fname}2_${side}`, [0, 0, -s * a * 1.05], damp);
        });
        const tw = Math.sin(t * 2.5 + 1.8) * 0.04;
        const ta = clamp(amt + tw, 0, 1.15);
        this._setBoneRot(`F_Thumb1_${side}`, [ta * 0.32, 0, -s * ta * 0.46], damp);
        this._setBoneRot(`F_Thumb2_${side}`, [ta * 0.40, 0, -s * ta * 0.56], damp);
      };
      curlHand('L', curlL);
      curlHand('R', curlR);

      if (this.matCyanRim) {
        this.matCyanRim.emissiveIntensity = lerp(this.matCyanRim.emissiveIntensity, cyanIntensity, damp);
      }
      this.brainHalo.material.opacity = lerp(this.brainHalo.material.opacity, brainHaloOp, damp);
      this.bodyHalo.material.opacity  = lerp(this.bodyHalo.material.opacity,  bodyHaloOp,  damp);
      this.brainHalo.rotation.z = t * 0.7;
      this.bodyHalo.rotation.z  = -t * 0.7;

      // Mirror hero bone pose cleanly to all 11 formation squad humanoids on Slide 1!
      this._syncSquadToHero();
    }

    _animateIndustrialProps(t, slideIdx) {
      // Slide 1 formation visibility (only active on Slide 1!)
      const showSquad = (slideIdx === 0 && this.progress < 0.55);
      this.squadGroup.visible = showSquad;
      this.propMarchFloor.visible = showSquad;
      this.fieldGroup.visible = !showSquad;

      const fieldBoost = (slideIdx === 8 || (slideIdx === 5 && this.subFocus.s6 === 'field')) ? 2.1 : 1.0;
      this.radarSweep.rotation.z = -t * 1.1;
      this.radarSweep.material.opacity = 0.07 * fieldBoost;
      this.fieldRings.forEach((ring, i) => {
        ring.material.opacity = clamp((i === 0 ? 0.34 : 0.22) * fieldBoost, 0.06, 0.82);
      });

      // Slide 3: Welding plate + active glow bead synced directly under downward-aimed torch nozzle!
      this.propWelding.visible = (slideIdx === 2);
      this.weldTorchGroup.visible = (slideIdx === 2);
      if (this.propWelding.visible && this.rigReady) {
        this.robot.updateMatrixWorld(true);
        // Project weldArcTip directly onto steel plate seam for 100% physical alignment!
        this.weldArcTip.getWorldPosition(this._tmpVecA);
        this.propWelding.worldToLocal(this._tmpVecA);
        this.weldGlowBead.position.set(clamp(this._tmpVecA.x, -0.25, 0.25), 0.92, 0.52);
        const pulse = 0.78 + Math.abs(Math.sin(t * 18)) * 0.55;
        this.weldGlowBead.scale.setScalar(pulse);
        this.weldArcTip.scale.setScalar(0.65 + Math.abs(Math.cos(t * 22)) * 0.65);
      }

      // Slide 4: TRUE TWO-HAND PALM-LOCKED CARGO CRATE (ZERO separation between hands and box!!)
      this.propLogistics.visible = (slideIdx === 3);
      if (this.propLogistics.visible && this.rigReady) {
        this.robot.updateMatrixWorld(true);
        this.palmMarkerL.getWorldPosition(this._tmpVecA);
        this.palmMarkerR.getWorldPosition(this._tmpVecB);
        // Convert both inner-palm world positions into propLogistics local space
        this.propLogistics.worldToLocal(this._tmpVecA);
        this.propLogistics.worldToLocal(this._tmpVecB);
        // Exact midpoint between left and right inner palms!
        this._tmpVecC.addVectors(this._tmpVecA, this._tmpVecB).multiplyScalar(0.5);
        this.activeCrate.position.copy(this._tmpVecC);
        // Align crate yaw directly with the line connecting left palm -> right palm!
        const dx = this._tmpVecB.x - this._tmpVecA.x;
        const dz = this._tmpVecB.z - this._tmpVecA.z;
        this.activeCrate.rotation.y = Math.atan2(-dz, dx);
        // Dynamically fit crate width cleanly to exact palm-to-palm span so BOTH palms touch flush!
        const span = Math.hypot(dx, dz);
        const fitScaleX = clamp(span / this.activeCrateWidth, 0.82, 1.18);
        this.activeCrate.scale.set(fitScaleX, 1, 1);
      }

      // Slide 5: Factory safety lane vs 5-finger precision stator manipulation
      this.propFactoryLane.visible = (slideIdx === 4 && this.subFocus.s5 === 'walk');
      this.handPrismGroup.visible = (slideIdx === 4 && this.subFocus.s5 === 'hand');
      if (this.handPrismGroup.visible) {
        this.handPrism.rotation.y = t * 1.4;
        this.handPrism.rotation.z = Math.sin(t * 1.6) * 0.25;
        this.tactileRings.forEach((tr, k) => {
          const p = (t * 1.3 + k * 0.33) % 1;
          const sc = 0.75 + p * 1.25;
          tr.scale.set(sc, sc, 1);
          tr.material.opacity = (1 - p) * 0.7;
        });
      }

      // Slide 6: VLA Precision Workcell
      this.propWorkcell.visible = (slideIdx === 5);

      // Slide 7: B2B EV Battery Line vs B2C Smart Home Care
      this.propAutoLine.visible = (slideIdx === 6 && this.subFocus.s7 === 'b2b');
      this.propHomeService.visible = (slideIdx === 6 && this.subFocus.s7 === 'b2c');

      // Slide 8: Daegu EV Wheel Hub Pneumatic Torque Bolting + 5-Industry Halo!
      this.orbitProp.visible = (slideIdx === 7);
      this.torqueWrenchGroup.visible = (slideIdx === 7);
      if (this.orbitProp.visible) {
        const boltPhase = (t * 0.95) % 1.0;
        const fastening = (boltPhase > 0.32 && boltPhase < 0.78);
        this.torqueOkRing.material.opacity = fastening ? (0.45 + Math.abs(Math.sin(t * 18)) * 0.55) : 0.22;
        this.torqueOkRing.scale.setScalar(fastening ? 1.06 : 1.0);
        this.orbitNodes.forEach((n, idx) => {
          const a = n.angle + t * (idx < 2 ? 0.65 : -0.48);
          n.mesh.position.set(
            Math.cos(a) * n.radius,
            Math.sin(a) * n.radius * Math.sin(n.tilt),
            Math.sin(a) * n.radius * Math.cos(n.tilt)
          );
          n.mesh.rotation.y = t * 1.6;
        });
      }

      // Slide 9: National Robot Test Field Proving Ground
      this.testFieldProp.visible = (slideIdx === 8);
      if (this.testFieldProp.visible) {
        const p = (t * 0.58) % 1;
        const sc = 0.5 + p * 4.8;
        this.testPulse.scale.set(sc, sc, 1);
        this.testPulse.material.opacity = (1 - p) * 0.65;
      }

      // Slide 10: CES 2027 Industrial QC Rig
      this.propQcRig.visible = (slideIdx === 9);
      if (this.propQcRig.visible) {
        this.qcLaserBar.position.y = 1.06 + Math.sin(t * 3.0) * 0.14;
      }
    }

    setScrollProgress(p) {
      this.targetProgress = clamp(p, 0, 10);
      const nearest = Math.round(this.targetProgress);
      if (nearest !== this.activeSlide) {
        this.activeSlide = nearest;
        this.slideTime = 0;
        this.targetDragY = 0;
        this.targetDragX = 0;
      }
    }

    setSubFocus(slideKey, value) { this.subFocus[slideKey] = value; }
    resetDrag() { this.targetDragY = 0; this.targetDragX = 0; }

    _bindEvents() {
      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });

      window.addEventListener('pointermove', (e) => {
        this.mouse.x = (e.clientX / window.innerWidth - 0.5) * 2;
        this.mouse.y = (e.clientY / window.innerHeight - 0.5) * 2;
        if (this.isDragging) {
          const dx = e.clientX - this.lastPointer.x;
          const dy = e.clientY - this.lastPointer.y;
          this.targetDragY += dx * 0.008;
          this.targetDragX = clamp(this.targetDragX + dy * 0.004, -0.35, 0.35);
          this.lastPointer = { x: e.clientX, y: e.clientY };
        }
      });

      window.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, a, .ed-panel, .stage-video-card, .photo-card, .s7-banner, .s9-aerial, .s10-photo, .lightbox, .overview-modal, .top-bar, .bottom-bar, .dot-nav')) return;
        this.isDragging = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      });
      window.addEventListener('pointerup', () => { this.isDragging = false; });
      window.addEventListener('dblclick', (e) => {
        if (!e.target.closest('button, .photo-card')) this.resetDrag();
      });
    }

    _animate() {
      requestAnimationFrame(() => this._animate());
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.time += dt;
      this.slideTime += dt;

      const pDamp = 1 - Math.exp(-8 * dt);
      this.progress = lerp(this.progress, this.targetProgress, pDamp);

      // Hybrid 3D × Real-Video Visibility:
      // Hide 3D robot & floor shadow on Slide 2 (PAC Gallery), Slide 5 Step 1 (CES 2026 Atlas Video),
      // Slide 7 (Unitree H2-X Video), and Slide 9 (Outdoor Field Test Video)!
      const near = (idx) => (Math.abs(this.progress - idx) < 0.45) || (this.activeSlide === idx && Math.abs(this.targetProgress - idx) < 0.1);
      const hide3D = near(1)
        || (near(4) && this.subFocus.s5 === 'walk')
        || near(6)
        || near(8);
      this.robot.visible = !hide3D;
      this.shadowFloor.visible = !hide3D;

      const i0 = Math.floor(this.progress);
      const i1 = Math.min(10, i0 + 1);
      const frac = smoothstep(this.progress - i0);

      const kf0 = this._getSlideKeyframe(i0);
      const kf1 = this._getSlideKeyframe(i1);

      const tgtRPos = new THREE.Vector3(
        lerp(kf0.rPos[0], kf1.rPos[0], frac),
        lerp(kf0.rPos[1], kf1.rPos[1], frac),
        lerp(kf0.rPos[2], kf1.rPos[2], frac)
      );
      const tgtRRotY = lerp(kf0.rRotY, kf1.rRotY, frac);
      const tgtCPos = new THREE.Vector3(
        lerp(kf0.cPos[0], kf1.cPos[0], frac),
        lerp(kf0.cPos[1], kf1.cPos[1], frac),
        lerp(kf0.cPos[2], kf1.cPos[2], frac)
      );
      const tgtCLook = new THREE.Vector3(
        lerp(kf0.cLook[0], kf1.cLook[0], frac),
        lerp(kf0.cLook[1], kf1.cLook[1], frac),
        lerp(kf0.cLook[2], kf1.cLook[2], frac)
      );

      this.dragRotY = lerp(this.dragRotY, this.targetDragY, 1 - Math.exp(-7 * dt));
      this.dragRotX = lerp(this.dragRotX, this.targetDragX, 1 - Math.exp(-7 * dt));

      const camDamp = 1 - Math.exp(-5.5 * dt);
      this.curRobotPos.lerp(tgtRPos, camDamp);
      this.curRobotRotY = lerp(this.curRobotRotY, tgtRRotY, camDamp);
      this.curCamPos.lerp(tgtCPos, camDamp);
      this.curCamLook.lerp(tgtCLook, camDamp);

      this.robot.position.copy(this.curRobotPos);
      const autoSpin = (this.activeSlide === 5 && this.subFocus.s6 === 'all') ? Math.sin(this.time * 0.45) * 0.22 : 0;
      this.robot.rotation.y = this.curRobotRotY + this.dragRotY + autoSpin;

      this.camera.position.set(
        this.curCamPos.x + this.mouse.x * 0.05,
        this.curCamPos.y - this.mouse.y * 0.035 + this.dragRotX * 0.5,
        this.curCamPos.z
      );
      this.camera.lookAt(this.curCamLook);

      if (this.robot.visible) {
        this._animateRig(this.time, this.activeSlide, dt);
        this._animateIndustrialProps(this.time, this.activeSlide);
      }
      this._updateNeuralField(this.time);

      this.renderer.render(this.scene, this.camera);
    }
  }

  global.RobotStage = RobotStage;
})(window);
