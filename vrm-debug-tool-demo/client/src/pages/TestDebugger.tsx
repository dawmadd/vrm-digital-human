/**
 * 测试调试工具页面
 * 
 * 这是一个简化版本，用于诊断问题
 * 不需要 VRM 文件也能运行
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";
import GUI from "lil-gui";

export default function TestDebugger() {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const guiRef = useRef<GUI | null>(null);
  const frameIdRef = useRef<number>(0);

  // 测试参数
  const testParamsRef = useRef({
    cubeX: 0,
    cubeY: 0,
    cubeZ: 0,
    cubeScale: 1,
    lightIntensity: 1,
  });

  useEffect(() => {
    if (!containerRef.current) return;

    // 创建场景
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    sceneRef.current = scene;

    // 创建相机
    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.position.z = 5;
    cameraRef.current = camera;

    // 创建渲染器
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 添加灯光
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(5, 5, 5);
    scene.add(directionalLight);

    // 创建一个测试立方体
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
    const cube = new THREE.Mesh(geometry, material);
    scene.add(cube);

    // 创建 GUI
    const gui = new GUI({ title: "Test Debugger" });
    const params = testParamsRef.current;

    const rotationFolder = gui.addFolder("Rotation");
    rotationFolder.add(params, "cubeX", -Math.PI, Math.PI, 0.01).name("X");
    rotationFolder.add(params, "cubeY", -Math.PI, Math.PI, 0.01).name("Y");
    rotationFolder.add(params, "cubeZ", -Math.PI, Math.PI, 0.01).name("Z");
    rotationFolder.open();

    const scaleFolder = gui.addFolder("Scale");
    scaleFolder.add(params, "cubeScale", 0.1, 3, 0.1).name("Scale");
    scaleFolder.open();

    const lightFolder = gui.addFolder("Light");
    lightFolder.add(params, "lightIntensity", 0, 2, 0.1).name("Intensity");
    lightFolder.open();

    gui.add(
      {
        reset: () => {
          params.cubeX = 0;
          params.cubeY = 0;
          params.cubeZ = 0;
          params.cubeScale = 1;
          params.lightIntensity = 1;
          (gui as any).updateDisplay?.();
        },
      },
      "reset"
    ).name("Reset All");

    guiRef.current = gui;

    // 动画循环
    const animate = () => {
      frameIdRef.current = requestAnimationFrame(animate);

      // 更新立方体
      cube.rotation.x = params.cubeX;
      cube.rotation.y = params.cubeY;
      cube.rotation.z = params.cubeZ;
      cube.scale.set(params.cubeScale, params.cubeScale, params.cubeScale);

      // 更新灯光
      directionalLight.intensity = params.lightIntensity;

      renderer.render(scene, camera);
    };

    animate();

    // 处理窗口大小变化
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
      gui.destroy();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full bg-gray-900"
      style={{ zIndex: 0 }}
    >
      <div
        style={{
          position: "absolute",
          top: "20px",
          left: "20px",
          color: "white",
          fontSize: "18px",
          fontFamily: "monospace",
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          padding: "20px",
          borderRadius: "8px",
        }}
      >
        <div>✅ 调试工具测试页面</div>
        <div style={{ fontSize: "14px", marginTop: "10px", color: "#90EE90" }}>
          如果您看到这条消息和一个绿色的立方体，说明调试工具工作正常！
        </div>
        <div style={{ fontSize: "14px", marginTop: "5px", color: "#FFD700" }}>
          右侧的控制面板可以调整立方体的旋转和大小。
        </div>
      </div>
    </div>
  );
}
