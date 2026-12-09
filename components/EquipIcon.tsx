import { equipBase } from "@/lib/logic.ts";
import { Blend, ChefHat, Coffee, CupSoda, Leaf, Refrigerator, Snowflake, Wrench } from "lucide-react";

const ICONS: Record<string, typeof Coffee> = {
  "에스프레소 머신": Coffee,
  그라인더: Blend,
  제빙기: Snowflake,
  블렌더: CupSoda,
  오븐: ChefHat,
  "냉장 쇼케이스": Refrigerator,
  "핸드드립 세트": Leaf,
};

export default function EquipIcon({ name, className = "size-5" }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? ICONS[equipBase(name)] ?? Wrench;
  return <Icon className={className} strokeWidth={1.75} />;
}
