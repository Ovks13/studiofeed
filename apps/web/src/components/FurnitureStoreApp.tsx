import React, { useMemo } from "react";
import type { RoomStyle } from "@studiofeed/shared";
import type { PhoneStyle } from "./PhoneFrameModal";
import { FurnitureCatalogue } from "./FurnitureCatalogue";

export function FurnitureStoreApp({
  phoneStyle,
  likes,
  backpack,
  placedCounts,
  onBuy,
  roomStyle,
  ownedDesigns,
  onApplyDesign,
  onClose,
  startPage,
  pageNonce
}: {
  phoneStyle: PhoneStyle;
  likes: number;
  backpack: Record<string, number>;
  placedCounts: Record<string, number>;
  onBuy: (itemId: string, customColor?: string) => void;
  roomStyle: RoomStyle;
  ownedDesigns: string[];
  onApplyDesign: (kind: "wall" | "floor", patch: Partial<RoomStyle>, priceLikes: number, designKey: string, label: string) => boolean;
  onClose: () => void;
  startPage: "walls" | "first";
  pageNonce: number;
}) {
  const ownedCounts = useMemo(() => {
    const counts: Record<string, number> = { ...backpack };
    for (const [id, n] of Object.entries(placedCounts)) counts[id] = (counts[id] ?? 0) + n;
    return counts;
  }, [backpack, placedCounts]);

  return (
    <div className={"fstore-app fc-phone " + (phoneStyle === "iphone" ? "ios" : "android")}>
      <FurnitureCatalogue
        compact
        likes={likes}
        ownedCounts={ownedCounts}
        onBuy={onBuy}
        roomStyle={roomStyle}
        ownedDesigns={ownedDesigns}
        onApplyDesign={onApplyDesign}
        onClose={onClose}
        startPage={startPage}
        pageNonce={pageNonce}
      />
    </div>
  );
}
