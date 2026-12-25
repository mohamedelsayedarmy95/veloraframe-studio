import React, { useEffect, useMemo } from "react";
import { applyMaterialAnimation, createMaterial, materialRecipe } from "../materials/library";
import { useSceneRuntime, useSceneUpdate } from "../runtime";
import type { LogoNodeSpec } from "../schema";
import { useLogoGeometry } from "./logoGeometry";

/** Brand mark from SVG, extruded and bevelled so strip lights trace its edges. */
export const LogoNode: React.FC<{ spec: LogoNodeSpec }> = ({ spec }) => {
  const { palette } = useSceneRuntime();
  const geometry = useLogoGeometry(spec.src, spec.depth, spec.bevel);
  const material = useMemo(() => createMaterial(materialRecipe(spec.material, palette)), [spec.material, palette]);
  useEffect(() => () => material.dispose(), [material]);

  useSceneUpdate((ctx) => applyMaterialAnimation(material, spec.material, ctx));
  return geometry ? <mesh geometry={geometry} material={material} /> : null;
};
