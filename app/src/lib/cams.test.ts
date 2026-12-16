import { expect, test } from "vitest";
import { splitKey } from "./cams";

test("the key is taken out of the address and the rest stays", () => {
  expect(splitKey("#cams_key=12ab-34cd")).toEqual({ key: "12ab-34cd", rest: "" });
  expect(splitKey("#place=Gliwice&cams_key=12ab-34cd")).toEqual({ key: "12ab-34cd", rest: "#place=Gliwice" });
  expect(splitKey("#cams_key=")).toEqual({ key: null, rest: "" });
  expect(splitKey("")).toEqual({ key: null, rest: "" });
});
