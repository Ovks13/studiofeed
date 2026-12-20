import React, { useMemo } from "react";
import { Backpack } from "lucide-react";
import type { PhoneStyle } from "./PhoneFrameModal";
import { FurnitureCatalogue } from "./FurnitureCatalogue";

export function FurnitureStoreApp({
  phoneStyle,
  likes,
  backpack,
  placedCounts,
  onBuy
}: {
  phoneStyle: PhoneStyle;
  likes: number;
  backpack: Record<string, number>;
  placedCounts: Record<string, number>;
  onBuy: (itemId: string, customColor?: string) => void;
}) {
  const bagTotal = useMemo(() => Object.values(backpack).reduce((a, b) => a + b, 0), [backpack]);
  const ownedCounts = useMemo(() => {
    const counts: Record<string, number> = { ...backpack };
    for (const [id, n] of Object.entries(placedCounts)) counts[id] = (counts[id] ?? 0) + n;
    return counts;
  }, [backpack, placedCounts]);

  return (
    <div className={"fstore-app fc-phone " + (phoneStyle === "iphone" ? "ios" : "android")}>
      <div className="fc-phone-head">
        <span className="fc-phone-title">Furniture Catalogue</span>
        <span className="fstore-bag-pill">
          <Backpack size={11} /> {bagTotal} in bag
        </span>
      </div>
      <FurnitureCatalogue compact likes={likes} ownedCounts={ownedCounts} onBuy={onBuy} />
    </div>
  );
}
