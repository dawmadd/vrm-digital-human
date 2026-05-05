/*
 * VRM Viewer Component - 全屏3D数字人展示组件 (修正版)
 * 修正内容：解决了动作之间相互影响的问题，通过在执行每个动作前重置关键骨骼状态实现。
 */

import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import type { VRM } from "@pixiv/three-vrm";

interface VRMViewerProps {
  onVRMLoaded?: (vrm: VRM) => void;
  background?: string;
  currentAnimation?: string;
}

const ARM_DOWN_LEFT = -1.3;
const ARM_DOWN_RIGHT = 1.3;

let mouthOpenTarget = 0;
let currentMouthOpen = 0;
let isSpeakingGlobal = false;
let speakStartTime = 0;
let expressionTarget = "neutral";

(window as any).__setMouthSpeaking = (speaking: boolean) => {
  isSpeakingGlobal = speaking;
  if (speaking) {
    speakStartTime = performance.now() / 1000;
  }
};

(window as any).__setExpression = (expr: string) => {
  expressionTarget = expr;
};

// --- 【关键修正：重置骨骼状态函数】 ---
// 在执行任何特定动作前，先将关键骨骼重置为默认姿态（自然下垂），防止动作叠加
const resetBones = (vrm: VRM) => {
  const humanoid = vrm.humanoid;
  if (!humanoid) return;

  const bonesToReset = [
    "spine", "head", "neck",
    "leftUpperArm", "leftLowerArm", "leftHand",
    "rightUpperArm", "rightLowerArm", "rightHand"
  ];

  bonesToReset.forEach(boneName => {
    const node = humanoid.getNormalizedBoneNode(boneName as any);
    if (node) {
      // 默认将旋转归零
      node.rotation.set(0, 0, 0);

      // 特殊处理：手臂默认下垂姿态
      if (boneName === "leftUpperArm") node.rotation.set(0, 0, ARM_DOWN_LEFT);
      if (boneName === "rightUpperArm") node.rotation.set(0, 0, ARM_DOWN_RIGHT);
    }
  });
};

const ANIMATIONS: Record<string, (vrm: VRM, t: number) => void> = {
  //待机
  idle: (vrm, t) => {
    const spine = vrm.humanoid?.getNormalizedBoneNode("spine");
    const head = vrm.humanoid?.getNormalizedBoneNode("head");
    const leftUpperArm = vrm.humanoid?.getNormalizedBoneNode("leftUpperArm");
    const rightUpperArm = vrm.humanoid?.getNormalizedBoneNode("rightUpperArm");

    if (spine) spine.rotation.set(Math.sin(t * 0.8) * 0.008, 0, 0);
    if (head) head.rotation.set(Math.sin(t * 0.5) * 0.015, Math.sin(t * 0.3) * 0.025, 0);
    if (leftUpperArm) leftUpperArm.rotation.set(0, 0, ARM_DOWN_LEFT + Math.sin(t * 0.6) * 0.015);
    if (rightUpperArm) rightUpperArm.rotation.set(0, 0, ARM_DOWN_RIGHT + Math.sin(t * 0.6 + 1) * 0.015);
  },
  //打招呼
  greeting: (vrm, t) => {
    const rightUpperArm = vrm.humanoid?.getNormalizedBoneNode("rightUpperArm");
    const rightLowerArm = vrm.humanoid?.getNormalizedBoneNode("rightLowerArm");
    const head = vrm.humanoid?.getNormalizedBoneNode("head");

//     if (rightUpperArm) rightUpperArm.rotation.set(1.5 + Math.sin(t * 3) * 0.12, -0.3, 0);
    if (rightUpperArm) rightUpperArm.rotation.set(-0.6, -1.5, 1.3);  //x：前后挥动高度，y:手臂选择程度，z:
//     if (rightLowerArm) rightLowerArm.rotation.set(1.2, Math.sin(t * 4) * 0.5, 0.7);  //3.控制小臂上下位置
//     if (rightLowerArm) rightLowerArm.rotation.set(1.2, 0, 0.7);  //3.控制小臂上下位置
    if (head) head.rotation.set(Math.sin(t * 2) * 0.06, Math.sin(t * 0.5) * 0.04, 0);
  },
  //对话
  talking: (vrm, t) => {
    const rightUpperArm = vrm.humanoid?.getNormalizedBoneNode("rightUpperArm");
    const rightLowerArm = vrm.humanoid?.getNormalizedBoneNode("rightLowerArm");
    const head = vrm.humanoid?.getNormalizedBoneNode("head");

    if (rightUpperArm) rightUpperArm.rotation.set(-0.6, -0.3, 0.6);
    if (rightLowerArm) rightLowerArm.rotation.set(-1.3, 0, 0);
    if (head) head.rotation.set(0.08 + Math.sin(t * 0.3) * 0.02, 0.08 + Math.sin(t * 0.2) * 0.015, 0);
  },
  //思考
  thinking: (vrm, t) => {
    const rightUpperArm = vrm.humanoid?.getNormalizedBoneNode("rightUpperArm");
    const leftUpperArm = vrm.humanoid?.getNormalizedBoneNode("leftUpperArm");
    const head = vrm.humanoid?.getNormalizedBoneNode("head");

    if (rightUpperArm) rightUpperArm.rotation.set(-0.2 + Math.sin(t * 1.5) * 0.04, 0, ARM_DOWN_RIGHT * 0.5 + Math.sin(t * 2) * 0.08);
    if (leftUpperArm) leftUpperArm.rotation.set(-0.2 + Math.sin(t * 1.5 + 1) * 0.04, 0, ARM_DOWN_LEFT * 0.5 + Math.sin(t * 2 + 1) * 0.08);
    if (head) head.rotation.set(Math.sin(t * 2) * 0.03, Math.sin(t * 1.5) * 0.06, 0);
  },
  //点头
  nodding: (vrm, t) => {
    const head = vrm.humanoid?.getNormalizedBoneNode("head");
    if (head) head.rotation.set(Math.sin(t * 3) * 0.12, 0, 0);
  },
};

function createClinicDecor(scene: THREE.Scene) {
  const decorGroup = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: 0xe8ebe9 }));
  floor.rotation.x = -Math.PI / 2;
  decorGroup.add(floor);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), new THREE.MeshStandardMaterial({ color: 0xf0f5f9 }));
  backWall.position.set(0, 2.5, -2);
  decorGroup.add(backWall);
  scene.add(decorGroup);
  return decorGroup;
}

export default function VRMViewer({
  onVRMLoaded,
  background,
  currentAnimation = "idle",
}: VRMViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const vrmRef = useRef<VRM | null>(null);
  const clockRef = useRef({ lastTime: 0, elapsed: 0 });
  const animationRef = useRef(currentAnimation);
  const frameIdRef = useRef<number>(0);
  const decorRef = useRef<THREE.Group | null>(null);

  animationRef.current = currentAnimation;

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (!background || background.startsWith("#") || background.startsWith("rgb")) {
      scene.background = new THREE.Color(background || "#1a1a2e");
      if (decorRef.current) {
        const c = new THREE.Color(background || "#1a1a2e");
        decorRef.current.visible = (c.r + c.g + c.b) > 1.5;
      }
    } else {
      new THREE.TextureLoader().load(background, (texture) => {
        scene.background = texture;
        if (decorRef.current) decorRef.current.visible = false;
      });
    }
  }, [background]);

  const initScene = useCallback(() => {
    if (!containerRef.current) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(25, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 1.3, 3.5);
    camera.lookAt(0, 1.2, 0);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.2, 0);
    controls.update();

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
    mainLight.position.set(2, 3, 3);
    scene.add(mainLight);

    decorRef.current = createClinicDecor(scene);
    decorRef.current.visible = false;

    const animate = () => {
      frameIdRef.current = requestAnimationFrame(animate);
      const now = performance.now() / 1000;
      const delta = clockRef.current.lastTime === 0 ? 0.016 : now - clockRef.current.lastTime;
      clockRef.current.lastTime = now;
      clockRef.current.elapsed += delta;
      const elapsed = clockRef.current.elapsed;

      if (vrmRef.current) {
        const vrm = vrmRef.current;

        // --- 【关键修正点：每一帧执行动画前先重置骨骼】 ---
        // 这确保了如果当前动画不包含某些骨骼的控制，它们会回到默认姿态，而不是保留上一个动作的状态
        resetBones(vrm);

        const animFn = ANIMATIONS[animationRef.current] || ANIMATIONS.idle;
        animFn(vrm, elapsed);

        if (isSpeakingGlobal) {
          const st = now - speakStartTime;
          mouthOpenTarget = 0.25 + Math.abs(Math.sin(st * 8.5)) * 0.2 + Math.abs(Math.sin(st * 12.3)) * 0.15;
        } else {
          mouthOpenTarget = 0;
        }
        currentMouthOpen += (mouthOpenTarget - currentMouthOpen) * 0.15;
        vrm.expressionManager?.setValue("aa", currentMouthOpen * 0.7);
        vrm.expressionManager?.setValue("oh", currentMouthOpen * 0.3);

        try {
          ["happy", "angry", "sad", "surprised", "relaxed"].forEach(name => vrm.expressionManager?.setValue(name, 0));
          if (expressionTarget === "happy") {
            vrm.expressionManager?.setValue("happy", 0.5 + Math.sin(elapsed * 0.5) * 0.1);
          } else if (expressionTarget === "surprised") {
            vrm.expressionManager?.setValue("surprised", 0.6);
          } else if (expressionTarget === "thinking") {
            vrm.expressionManager?.setValue("relaxed", 0.3);
          } else {
            vrm.expressionManager?.setValue("relaxed", 0.15);
          }
        } catch (e) {}

        const blinkCycle = elapsed % 4;
        if (blinkCycle > 3.6 && blinkCycle < 3.8) {
          vrm.expressionManager?.setValue("blink", Math.sin((blinkCycle - 3.6) / 0.2 * Math.PI));
        } else {
          vrm.expressionManager?.setValue("blink", 0);
        }

        vrm.update(delta);
      }
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(frameIdRef.current);
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    initScene();
  }, [initScene]);

  useEffect(() => {
    const loadVRM = (url: string) => {
      if (!sceneRef.current) return;
      if (vrmRef.current) {
        sceneRef.current.remove(vrmRef.current.scene);
        VRMUtils.deepDispose(vrmRef.current.scene);
      }
      const loader = new GLTFLoader();
      loader.register((parser) => new VRMLoaderPlugin(parser));
      loader.load(url, (gltf) => {
        const vrm = gltf.userData.vrm as VRM;
        sceneRef.current?.add(vrm.scene);
        vrm.scene.rotation.y = 0;

        // 初始加载时也进行一次重置
        resetBones(vrm);

        vrmRef.current = vrm;
        if (onVRMLoaded) onVRMLoaded(vrm);
      });
    };
    (window as any).__loadVRM = loadVRM;
  }, [onVRMLoaded]);

  return <div ref={containerRef} className="fixed inset-0 w-full h-full" style={{ zIndex: 0 }} />;
}

export { ANIMATIONS };
export type { VRMViewerProps };
