import DemoDashboard from "./DemoDashboard";
import { mockDemoFeatures, mockStoreData } from "@/lib/mockStoreData";

export default function DemoPage() {
  return (
    <DemoDashboard
      storeData={mockStoreData}
      demoFeatures={mockDemoFeatures}
    />
  );
}
