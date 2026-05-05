import VRMDebugger from "@/components/VRMDebugger";

export default function Home() {
  const handleParamsExport = (params: any) => {
    console.log("导出的参数：", params);
    // 这个函数会在您点击"导出"按钮时被调用
    // 您可以在这里处理导出的参数
  };

  return (
    <VRMDebugger
      vrmUrl="/ai_man1.vrm"
      onParamsExport={handleParamsExport}
    />
  );
}
