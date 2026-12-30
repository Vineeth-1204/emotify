import { expect, test } from "vitest";
import { toMobile } from "./phone";

test("accepts the ways people write a mobile number", () => {
  expect(toMobile("+91 98765 43210")).toBe("9876543210");
  expect(toMobile("098765-43210")).toBe("9876543210");
  expect(toMobile("9123456789")).toBe("9123456789");
  expect(toMobile("91234567890")).toBe("9123456789");
});
