/**
 * VRM Bone Debugger Component - Simplified Version
 *
 * 简化版本，用于诊断问题
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { VRMLoaderPlugin } from "@pixiv/three-vrm";
import type { VRM } from "@pixiv/three-vrm";
import GUI from "lil-gui";

interface VRMDebuggerProps {
  vrmUrl: string;
  onParamsExport?: (params: any) => void;
}

export default function VRMDebugger({ vrmUrl, onParamsExport }: VRMDebuggerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const vrmRef = useRef<VRM | null>(null);
  const guiRef = useRef<GUI | null>(null);
  const frameIdRef = useRef<number>(0);
  const statusRef = useRef<HTMLDivElement>(null);

  // 更新状态信息
  const updateStatus = (message: string) => {
    console.log(message);
    if (statusRef.current) {
      statusRef.current.textContent = message;
    }
  };

  useEffect(() => {
    try {
      updateStatus("初始化中...");

      if (!containerRef.current) {
        updateStatus("错误：容器未找到");
        return;
      }

      // 创建场景
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x1a1a2e);
      sceneRef.current = scene;
      updateStatus("场景已创建");

      // 创建相机
      const camera = new THREE.PerspectiveCamera(
        25,
        window.innerWidth / window.innerHeight,
        0.1,
        100
      );
      camera.position.set(0, 1.3, 3.5);
      camera.lookAt(0, 1.2, 0);
      cameraRef.current = camera;
      updateStatus("相机已创建");

      // 创建渲染器
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      containerRef.current.appendChild(renderer.domElement);
      rendererRef.current = renderer;
      updateStatus("渲染器已创建");

      // 添加灯光
      scene.add(new THREE.AmbientLight(0xffffff, 0.7));
      const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
      mainLight.position.set(2, 3, 3);
      scene.add(mainLight);
      updateStatus("灯光已添加");

      // 添加轨道控制
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 1.2, 0);
      controls.update();
      updateStatus("控制已添加");

      // 动画循环
      const animate = () => {
        frameIdRef.current = requestAnimationFrame(animate);

        if (vrmRef.current) {
          vrmRef.current.update(0.016);
        }

        renderer.render(scene, camera);
      };

      animate();
      updateStatus("动画循环已启动");

      // 窗口大小变化处理
      const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      };

      window.addEventListener("resize", handleResize);

      // 加载 VRM 模型
      updateStatus(`开始加载 VRM: ${vrmUrl}`);

      const loader = new GLTFLoader();
      loader.register((parser: any) => new VRMLoaderPlugin(parser));

      loader.load(
        vrmUrl,
        (gltf: any) => {
          updateStatus("GLTF 已加载，检查 VRM...");
          console.log("GLTF userData:", gltf.userData);

          const vrm = gltf.userData.vrm as VRM;
          if (!vrm) {
            updateStatus("错误：GLTF 中未找到 VRM");
            console.error("VRM not found in GLTF");
            return;
          }

          scene.add(vrm.scene);
          vrmRef.current = vrm;
          updateStatus("VRM 加载成功！");

          // 创建 GUI
          if (guiRef.current) guiRef.current.destroy();

          const gui = new GUI({ title: "VRM Bone Debugger" });
          guiRef.current = gui;

          // 添加骨骼控制
          const bonesFolder = gui.addFolder("Bones");
          const boneNames = [
            "rightUpperArm",
            "rightLowerArm",
            "rightHand",
            "leftUpperArm",
            "leftLowerArm",
            "leftHand",
            "head",
            "neck",
            "spine",
          ];

          const boneParams: any = {};

          boneNames.forEach((boneName) => {
            boneParams[boneName] = { x: 0, y: 0, z: 0 };
            const boneFolder = bonesFolder.addFolder(boneName);
            boneFolder
              .add(boneParams[boneName], "x", -Math.PI, Math.PI, 0.01)
              .name("X")
              .onChange(() => {
                const bone = vrm.humanoid?.getNormalizedBoneNode(boneName as any);
                if (bone) {
                  bone.rotation.x = boneParams[boneName].x;
                }
              });
            boneFolder
              .add(boneParams[boneName], "y", -Math.PI, Math.PI, 0.01)
              .name("Y")
              .onChange(() => {
                const bone = vrm.humanoid?.getNormalizedBoneNode(boneName as any);
                if (bone) {
                  bone.rotation.y = boneParams[boneName].y;
                }
              });
            boneFolder
              .add(boneParams[boneName], "z", -Math.PI, Math.PI, 0.01)
              .name("Z")
              .onChange(() => {
                const bone = vrm.humanoid?.getNormalizedBoneNode(boneName as any);
                if (bone) {
                  bone.rotation.z = boneParams[boneName].z;
                }
              });
          });

          bonesFolder.open();

          // 导出功能
          const exportFolder = gui.addFolder("Export");
          exportFolder
            .add(
              {
                export: () => {
                  const json = JSON.stringify(boneParams, null, 2);
                  console.log("Exported Parameters:", json);
                  navigator.clipboard.writeText(json);
                  alert("Parameters copied to clipboard!");
                  if (onParamsExport) onParamsExport(boneParams);
                },
              },
              "export"
            )
            .name("Export to JSON");

          exportFolder.open();
        },
        (progress: ProgressEvent) => {
          const percent = Math.round((progress.loaded / progress.total) * 100);
          updateStatus(`加载中... ${percent}%`);
        },
        (error: any) => {
          updateStatus(`加载失败: ${error.message}`);
          console.error("Failed to load VRM:", error);
        }
      );

      return () => {
        window.removeEventListener("resize", handleResize);
        cancelAnimationFrame(frameIdRef.current);
        renderer.dispose();
        if (guiRef.current) guiRef.current.destroy();
      };
    } catch (error) {
      updateStatus(`初始化错误: ${error}`);
      console.error("Initialization error:", error);
    }
  }, [vrmUrl, onParamsExport]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full bg-gray-900"
      style={{ zIndex: 0 }}
    >
      <div
        ref={statusRef}
        style={{
          position: "absolute",
          top: "20px",
          left: "20px",
          color: "white",
          fontSize: "14px",
          fontFamily: "monospace",
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          padding: "10px",
          borderRadius: "4px",
          maxWidth: "300px",
          wordWrap: "break-word",
        }}
      >
        初始化中...
      </div>
    </div>
  );
}
