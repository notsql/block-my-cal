import { typeid } from "typeid-js";

export type IdPrefix =
  | "usr"
  | "ses"
  | "acc"
  | "ver"
  | "evt"
  | "mbr"
  | "team"
  | "room"
  | "blk"
  | "gst"
  | "mtg"
  | "job"
  | "con"
  | "itm"
  | "gec";

export const newId = (prefix: IdPrefix): string => typeid(prefix).toString();
