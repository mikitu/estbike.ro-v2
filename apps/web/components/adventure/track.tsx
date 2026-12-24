"use client";

import { useEffect, useRef } from "react";
import { drawAdventureTrack } from "../../../../packages/ui/adventure-track";

export function AdventureTrack({ segments, label, colour }: {segments: number[][][]; label: string; colour: string}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) return drawAdventureTrack(canvas.current,segments,colour);
  },[segments,colour]);
  return <canvas ref={canvas} aria-label={label} role="img" style={{display:"block",width:"100%",height:240}}/>;
}
