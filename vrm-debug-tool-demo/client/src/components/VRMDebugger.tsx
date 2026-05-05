/**
 * VRM Bone Debugger Component
 * 
 * 使用 lil-gui 实时调整 VRM 骨骼旋转参数的调试工具
 * 
 * 功能：
 * - 实时调整每个骨骼的 X、Y、Z 旋转参数
 * - 实时预览效果
 * - 导出调整后的参数为 JSON
 * - 支持预设动作快速切换
 */

import { useEffect, useRef, useCallback } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import type { VRM } from "@pixiv/three-vrm";
import GUI from "lil-gui";

interface BoneParams {
  [boneName: string]: {
    x: number;
    y: number;
    z: number;
  };
}

interface VRMDebuggerProps {
  vrmUrl: string;
  onParamsExport?: (params: BoneParams) => void;
}

export default function VRMDebugger({ vrmUrl, onParamsExport }: VRMDebuggerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const vrmRef = useRef<VRM | null>(null);
  const guiRef = useRef<GUI | null>(null);
  const frameIdRef = useRef<number>(0);

  // 骨骼参数状态
  const boneParamsRef = useRef<BoneParams>({
    rightUpperArm: { x: -0.6, y: -1.5, z: 1.3 },
    rightLowerArm: { x: -1.3, y: 0, z: 0 },
    rightHand: { x: 0, y: 0, z: 0 },
    leftUpperArm: { x: 0, y: 0, z: -1.3 },
    leftLowerArm: { x: 0, y: 0, z: 0 },
    leftHand: { x: 0, y: 0, z: 0 },
    head: { x: 0, y: 0, z: 0 },
    neck: { x: 0, y: 0, z: 0 },
    spine: { x: 0, y: 0, z: 0 },
  });

  // 预设动作
  const presetsRef = useRef({
    greeting: {
      rightUpperArm: { x: -0.6, y: -1.5, z: 1.3 },
      rightLowerArm: { x: -1.3, y: 0, z: 0 },
      head: { x: 0.08, y: 0.08, z: 0 },
    },
    talking: {
      rightUpperArm: { x: -0.6, y: -0.3, z: 0.6 },
      rightLowerArm: { x: -1.3, y: 0, z: 0 },
      head: { x: 0.08, y: 0.08, z: 0 },
    },
    thinking: {
      rightUpperArm: { x: -0.2, y: 0, z: 1.3 },
      leftUpperArm: { x: -0.2, y: 0, z: -1.3 },
      head: { x: 0, y: 0, z: 0 },
    },
    idle: {
      rightUpperArm: { x: 0, y: 0, z: 1.3 },
      leftUpperArm: { x: 0, y: 0, z: -1.3 },
      head: { x: 0, y: 0, z: 0 },
    },
  });

  // 初始化场景
  const initScene = useCallback(() => {
    if (!containerRef.current) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      25,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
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

    const animate = () => {
      frameIdRef.current = requestAnimationFrame(animate);

      if (vrmRef.current) {
        const vrm = vrmRef.current;
        const params = boneParamsRef.current;

        // 应用骨骼参数
        Object.entries(params).forEach(([boneName, rotation]) => {
          const bone = vrm.humanoid?.getNormalizedBoneNode(boneName as any);
          if (bone) {
            bone.rotation.set(rotation.x, rotation.y, rotation.z);
          }
        });

        vrm.update(0.016);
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

  // 初始化 GUI
  const initGUI = useCallback(() => {
    if (guiRef.current) guiRef.current.destroy();

    const gui = new GUI({ title: "VRM Bone Debugger" });
    const params = boneParamsRef.current;

    // 创建骨骼调整文件夹
    const bonesFolder = gui.addFolder("Bones");

    Object.entries(params).forEach(([boneName, rotation]) => {
      const boneFolder = bonesFolder.addFolder(boneName);
      boneFolder.add(rotation, "x", -Math.PI, Math.PI, 0.01).name("X Rotation");
      boneFolder.add(rotation, "y", -Math.PI, Math.PI, 0.01).name("Y Rotation");
      boneFolder.add(rotation, "z", -Math.PI, Math.PI, 0.01).name("Z Rotation");
    });

    bonesFolder.open();

    // 预设动作
    const presetsFolder = gui.addFolder("Presets");
    const presetNames = Object.keys(presetsRef.current) as Array<
      keyof typeof presetsRef.current
    >;

    presetNames.forEach((presetName) => {
      presetsFolder.add(
        {
          apply: () => {
            const preset = presetsRef.current[presetName];
            Object.entries(preset).forEach(([boneName, rotation]) => {
              if (params[boneName]) {
                params[boneName].x = rotation.x;
                params[boneName].y = rotation.y;
                params[boneName].z = rotation.z;
              }
            });
            // 更新 GUI 显示
            (gui as any).updateDisplay();
          },
        },
        "apply"
      );
    });

    presetsFolder.open();

    // 导出功能
    const exportFolder = gui.addFolder("Export");
    exportFolder
      .add(
        {
          exportJSON: () => {
            const json = JSON.stringify(params, null, 2);
            console.log("Exported Parameters:");
            console.log(json);
            // 复制到剪贴板
            navigator.clipboard.writeText(json).then(() => {
              alert("Parameters copied to clipboard!");
            });
            if (onParamsExport) onParamsExport(params);
          },
        },
        "exportJSON"
      )
      .name("Export to JSON");

    exportFolder
      .add(
        {
          reset: () => {
            Object.entries(params).forEach(([boneName, rotation]) => {
              rotation.x = 0;
              rotation.y = 0;
              rotation.z = 0;
            });
            (gui as any).updateDisplay();
          },
        },
        "reset"
      )
      .name("Reset All");

    exportFolder.open();

    guiRef.current = gui;
  }, [onParamsExport]);

  // 加载 VRM 模型
  useEffect(() => {
    const loadVRM = () => {
      if (!sceneRef.current) return;

      const loader = new GLTFLoader();
      loader.register((parser: any) => new VRMLoaderPlugin(parser));

      loader.load(vrmUrl, (gltf: any) => {
        const vrm = gltf.userData.vrm as VRM;
        sceneRef.current?.add(vrm.scene);
        vrmRef.current = vrm;
        initGUI();
      });
    };

    loadVRM();
  }, [vrmUrl, initGUI]);

  // 初始化场景
  useEffect(() => {
    initScene();
  }, [initScene]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full"
      style={{ zIndex: 0 }}
    />
  );
}
