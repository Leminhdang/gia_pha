import { familyHome } from "@/server/family-config";
import { redirect } from "next/navigation";
export default function Home() {
  redirect(familyHome);
}
