import type { FilmSpecInput } from "../engine/schema/film";
import { m1CoreTest } from "./m1-core-test";
import { m2TypeData } from "./m2-type-data";
import { m3Sound } from "./m3-sound";
import { m4Arabic } from "./m4-arabic";
import { m5Objects } from "./m5-objects";
import { m6Cinema } from "./m6-cinema";
import { m7Worlds } from "./m7-worlds";
import { showcase } from "./showcase";

/** Every film here is registered automatically in each of its output aspects (see Root.tsx). */
export const FILMS: FilmSpecInput[] = [
  m1CoreTest,
  m2TypeData,
  m3Sound,
  m4Arabic,
  m5Objects,
  m6Cinema,
  m7Worlds,
  showcase,
];
