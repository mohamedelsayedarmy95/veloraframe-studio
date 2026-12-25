import { config } from "@remotion/eslint-config-flat";

export default [
  ...[config].flat(),
  {
    // These files hold film data. Their "transition" keys are scene transitions, not CSS ones.
    files: ["src/looks/index.ts", "src/stage3d/plan.ts"],
    rules: { "@remotion/non-pure-animation": "off" },
  },
];
