import DemoDashboard from "./DemoDashboard";
import { mockStoreData } from "@/lib/mockStoreData";

export default function DemoPage() {
  return <DemoDashboard storeData={mockStoreData} />;
}
